const fs = require("fs/promises");
const crypto = require("crypto");
const path = require("path");
const pool = require("./db");

const MIGRATIONS_DIR = path.resolve(__dirname, "..", "migrations");
const MIGRATION_LOCK_KEY = "erp_schema_migration_lock";
const ALLOWED_DUPLICATE_PREFIXES = Object.freeze({
  "046": Object.freeze(["046_customer_credit_note_refunds.sql", "046_delivery_proof_track.sql"]),
  "066": Object.freeze([
    "066_pos_delivery_permission.sql",
    "066_posted_journal_line_insert_guard.sql",
  ]),
  "099": Object.freeze(["099_document_attachments.sql", "099_employee_user_link_unique.sql"]),
});
const PREVIOUS_MIGRATION_CHECKSUMS = Object.freeze({
  "063_numbered_document_void_guards.sql": Object.freeze([
    "d89b5cba9be436e7dc104a0f8b5aa7f8f5b889e5f64850e9e686886d6c3f398d",
  ]),
  "097_remove_demo_fixture_data.sql": Object.freeze([
    "09ba97eee0fa0add1f271b925a21c91e15aa9573ea8735325f3c2b955413293a",
    "75e1188c8b3ed633b3b6c6f225513c58c96f1d483b542696c7b9490d124a39b5",
    "a634fb7ae987697796ae333b68e5796475f0953130fc4ae9e9e46a8027607e9b",
  ]),
  "130_phase1_navigation_permissions.sql": Object.freeze([
    "6ea8466c093d21c34499c5c47cffe266be01c2fb1cf523bb084043962d09b6a3",
  ]),
});

function isApprovedPreviousChecksum(file, checksum) {
  return PREVIOUS_MIGRATION_CHECKSUMS[file]?.includes(checksum) || false;
}

function checksumForSql(sql) {
  return crypto.createHash("sha256").update(sql).digest("hex");
}

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS erp_schema_migrations (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      checksum TEXT,
      status TEXT NOT NULL DEFAULT 'applied',
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    ALTER TABLE IF EXISTS erp_schema_migrations
      ADD COLUMN IF NOT EXISTS checksum TEXT,
      ADD COLUMN IF NOT EXISTS status TEXT;
  `);

  await client.query(`
    UPDATE erp_schema_migrations
    SET status = COALESCE(status, 'applied')
    WHERE status IS NULL;
  `);
}

async function getAppliedMigrations(client) {
  const result = await client.query(
    "SELECT name, checksum FROM erp_schema_migrations WHERE status <> 'failed' ORDER BY name",
  );
  return new Map(result.rows.map((row) => [row.name, row.checksum || null]));
}

async function backfillMissingChecksums(client, checksums, { dryRun = false } = {}) {
  const missing = await client.query(
    "SELECT name FROM erp_schema_migrations WHERE checksum IS NULL",
  );
  for (const row of missing.rows) {
    const checksum = checksums.get(row.name);
    if (!checksum) {
      throw new Error(`Applied migration ${row.name} has no shipped migration file`);
    }
    if (!dryRun) {
      await client.query(
        "UPDATE erp_schema_migrations SET checksum = $2 WHERE name = $1 AND checksum IS NULL",
        [row.name, checksum],
      );
    }
  }
  return missing.rows.length;
}

async function listMigrationFiles() {
  const entries = await fs.readdir(MIGRATIONS_DIR);
  return entries.filter((name) => name.endsWith(".sql")).sort();
}

async function ensureYearlyPartitions(client, parentTable, prefix) {
  const year = new Date().getFullYear();
  for (let y = year - 1; y <= year + 2; y += 1) {
    const partition = `${prefix}_${y}`;
    const from = `${y}-01-01`;
    const to = `${y + 1}-01-01`;
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${partition}
      PARTITION OF ${parentTable}
      FOR VALUES FROM ('${from}') TO ('${to}');
    `);
    if (parentTable === "erp_audit_log") {
      await client.query(`ALTER TABLE ${partition} ENABLE ROW LEVEL SECURITY`);
      await client.query(`ALTER TABLE ${partition} FORCE ROW LEVEL SECURITY`);
      await client.query(`DROP POLICY IF EXISTS erp_audit_log_tenant_company ON ${partition}`);
      await client.query(
        `CREATE POLICY erp_audit_log_tenant_company ON ${partition}
         USING (company_id::text = current_setting('app.company_id', true))
         WITH CHECK (company_id::text = current_setting('app.company_id', true))`,
      );
    }
  }
}

async function ensureAuditPartitions(client) {
  const auditExists = await client.query("SELECT to_regclass('public.erp_audit_log') AS name");
  if (auditExists.rows[0]?.name) {
    await ensureYearlyPartitions(client, "erp_audit_log", "erp_audit_log");
  }
}

async function grantApplicationRoles(client) {
  const roles = await client.query("SELECT rolname FROM pg_roles WHERE rolname = ANY($1::text[])", [
    ["ayawin_app", "ayawin_worker"],
  ]);
  if (roles.rowCount !== 2) return;

  const tables = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name LIKE 'erp_%'`,
  );
  for (const { table_name: tableName } of tables.rows) {
    const quotedTable = `"${tableName.replace(/"/g, '""')}"`;
    await client.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ${quotedTable} TO ayawin_app, ayawin_worker`,
    );
  }

  const sequences = await client.query(
    `SELECT sequence_name FROM information_schema.sequences
     WHERE sequence_schema = 'public' AND sequence_name LIKE 'erp_%'`,
  );
  for (const { sequence_name: sequenceName } of sequences.rows) {
    const quotedSequence = `"${sequenceName.replace(/"/g, '""')}"`;
    await client.query(
      `GRANT USAGE, SELECT ON SEQUENCE ${quotedSequence} TO ayawin_app, ayawin_worker`,
    );
  }
}

async function runMigrations(options = {}) {
  const { dryRun = false, client: suppliedClient = null } = options;
  const client = suppliedClient || (await pool.connect());
  const applied = [];
  const pending = [];
  const lockName = MIGRATION_LOCK_KEY;

  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [lockName]);
    const files = await listMigrationFiles();
    await validateMigrationFiles(files);
    if (!dryRun) {
      await ensureMigrationsTable(client);
    }
    let done = new Map();
    const ledgerExists = await client.query(
      "SELECT to_regclass('public.erp_schema_migrations') AS name",
    );
    if (ledgerExists.rows[0]?.name) {
      done = await getAppliedMigrations(client);
    }

    const checksums = new Map();
    for (const file of files) {
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      checksums.set(file, checksumForSql(sql));
    }

    if (!dryRun && ledgerExists.rows[0]?.name) {
      await backfillMissingChecksums(client, checksums);
      await client.query("ALTER TABLE erp_schema_migrations ALTER COLUMN checksum SET NOT NULL");
    }

    for (const file of files) {
      const filePath = path.join(MIGRATIONS_DIR, file);
      const sql = await fs.readFile(filePath, "utf8");
      const expectedChecksum = checksums.get(file);
      const recordedChecksum = done.get(file);

      if (recordedChecksum && recordedChecksum !== expectedChecksum) {
        if (!isApprovedPreviousChecksum(file, recordedChecksum)) {
          throw new Error(
            `Migration checksum mismatch for ${file}: recorded ${recordedChecksum}, expected ${expectedChecksum}`,
          );
        }
        if (!dryRun) {
          await client.query(
            "UPDATE erp_schema_migrations SET checksum = $2 WHERE name = $1 AND checksum = $3",
            [file, expectedChecksum, recordedChecksum],
          );
        }
        done.set(file, expectedChecksum);
      }

      if (done.has(file)) {
        continue;
      }

      pending.push({ file, checksum: expectedChecksum });
      if (dryRun) {
        continue;
      }

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await grantApplicationRoles(client);
        await client.query(
          "INSERT INTO erp_schema_migrations (name, checksum, status, applied_at) VALUES ($1, $2, 'applied', NOW()) ON CONFLICT (name) DO UPDATE SET checksum = EXCLUDED.checksum, status = 'applied', applied_at = NOW()",
          [file, expectedChecksum],
        );
        await client.query("COMMIT");
        applied.push(file);
      } catch (err) {
        await client.query("ROLLBACK");
        await client.query(
          "INSERT INTO erp_schema_migrations (name, checksum, status, applied_at) VALUES ($1, $2, 'failed', NOW()) ON CONFLICT (name) DO UPDATE SET checksum = EXCLUDED.checksum, status = 'failed', applied_at = NOW()",
          [file, expectedChecksum],
        );
        throw err;
      }
    }

    if (!dryRun) {
      await ensureAuditPartitions(client);
    }

    return { applied, pending, total: files.length, dryRun };
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext($1))", [lockName]).catch(() => {});
    if (!suppliedClient) {
      client.release();
    }
  }
}

async function getMigrationStatus() {
  const files = await listMigrationFiles();
  const ledgerExists = await pool.query(
    "SELECT to_regclass('public.erp_schema_migrations') AS name",
  );
  const result = ledgerExists.rows[0]?.name
    ? await pool.query(
        "SELECT name, checksum, status, applied_at FROM erp_schema_migrations ORDER BY name",
      )
    : { rows: [] };
  const applied = new Map(result.rows.map((row) => [row.name, row]));
  const pending = [];

  for (const file of files) {
    const row = applied.get(file);
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    const currentChecksum = checksumForSql(sql);
    if (!row) {
      pending.push({ file, checksum: currentChecksum, status: "pending" });
      continue;
    }
    if (!row.checksum) {
      pending.push({ file, checksum: currentChecksum, status: "checksum_missing" });
      continue;
    }
    if (
      row.checksum &&
      row.checksum !== currentChecksum &&
      !isApprovedPreviousChecksum(file, row.checksum)
    ) {
      pending.push({
        file,
        checksum: currentChecksum,
        status: "checksum_mismatch",
        recorded: row.checksum,
      });
    }
  }

  return {
    pending,
    applied: result.rows,
    ready:
      files.every((file) => {
        const row = applied.get(file);
        return Boolean(row) && row.status !== "failed";
      }) && pending.length === 0,
  };
}

async function assertMigrationsReady() {
  const status = await getMigrationStatus();
  if (!status.ready) {
    throw new Error(`Database migrations are not ready: ${status.pending.length} pending or invalid`);
  }
  return status;
}

async function validateMigrationFiles(files) {
  const prefixes = new Map();
  for (const file of files) {
    const match = /^([0-9]+)_/.exec(file);
    if (!match) throw new Error(`Migration file ${file} does not start with a numeric prefix`);
    const prefix = match[1];
    const names = prefixes.get(prefix) || [];
    names.push(file);
    prefixes.set(prefix, names);
  }
  for (const [prefix, names] of prefixes) {
    if (names.length < 2) continue;
    const allowed = ALLOWED_DUPLICATE_PREFIXES[prefix];
    if (!allowed || names.slice().sort().join("\n") !== allowed.slice().sort().join("\n")) {
      throw new Error(
        `Unexpected duplicate migration numeric prefix ${prefix}: ${names.join(", ")}`,
      );
    }
  }
}

module.exports = {
  runMigrations,
  getMigrationStatus,
  assertMigrationsReady,
  ensureAuditPartitions,
  checksumForSql,
  isApprovedPreviousChecksum,
  validateMigrationFiles,
  backfillMissingChecksums,
};
