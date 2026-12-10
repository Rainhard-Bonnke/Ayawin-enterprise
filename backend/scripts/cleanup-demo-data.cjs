require("dotenv").config();
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const pool = require("../src/db");
const { CLEANUP_TARGETS, DOCUMENT_NUMBER_COLUMNS } = require("./demo-seed-manifest.cjs");

function parseArgs(argv) {
  const companyArgs = argv.filter((arg) => arg.startsWith("--company="));
  const companyArg = companyArgs[0];
  const companyCode = companyArg
    ? companyArg.slice("--company=".length).trim().toUpperCase()
    : "";
  const supportedArgs = argv.every((arg) => arg === "--confirm" || arg.startsWith("--company="));
  const duplicateConfirm = argv.filter((arg) => arg === "--confirm").length > 1;
  if (!companyCode || companyArgs.length !== 1 || duplicateConfirm || !supportedArgs) {
    throw new Error("A company code is required. Usage: node scripts/cleanup-demo-data.cjs --company=CODE [--confirm]");
  }
  return {
    companyCode,
    confirm: argv.includes("--confirm"),
    dryRun: !argv.includes("--confirm"),
  };
}

function assertSeededDocuments(documentRows, seedRecordIds) {
  const unverified = documentRows.filter(
    (row) => !seedRecordIds.has(`${row.table}:${row.id}`),
  );
  if (unverified.length > 0) {
    throw new Error(
      `Refusing cleanup: company has documents not verified as demo-seed records: ${JSON.stringify(unverified)}`,
    );
  }
  return documentRows;
}

async function runCleanup(options, dependencies) {
  if (!options.companyCode) throw new Error("A company code is required");
  const company = await dependencies.findCompany(options.companyCode);
  const documents = await dependencies.assertDemoDocuments(company.id);
  const targets = await dependencies.previewTargets(company.id);
  const result = {
    mode: options.confirm ? "confirmed" : "dry-run",
    company: { id: company.id, code: company.code, name: company.name },
    documentCount: documents.length,
    preview: targets,
  };
  if (dependencies.onPreview) await dependencies.onPreview(result);
  if (!options.confirm || targets.length === 0) return result;

  const backup = await dependencies.backup();
  if (!backup || !backup.path) {
    throw new Error("Database backup did not produce a verified file; cleanup aborted");
  }
  result.backup = backup.path;
  result.touched = await dependencies.applyCleanup(company, targets);
  return result;
}

function runBackup() {
  const result = spawnSync(process.execPath, [path.resolve(__dirname, "backup-db.cjs")], {
    cwd: path.resolve(__dirname, ".."),
    encoding: "utf8",
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Database backup failed: ${result.error?.message || result.stderr || result.stdout || "unknown error"}`);
  }
  const match = String(result.stdout || "").match(/Backup written to (.+\.sql)/);
  if (!match) throw new Error("Backup completed without returning its file path");
  const backupPath = match[1].trim();
  const stats = fs.statSync(backupPath);
  if (!stats.isFile() || stats.size === 0) throw new Error("Database backup is empty; cleanup aborted");
  return { path: backupPath };
}

async function findTarget(client, companyCode) {
  const result = await client.query(
    "SELECT id, code, name FROM erp_companies WHERE UPPER(code)=UPPER($1) AND is_deleted=FALSE",
    [companyCode],
  );
  if (!result.rowCount) throw new Error(`Company code ${companyCode} was not found`);
  return result.rows[0];
}

async function loadSeedRecordIds(client, companyId) {
  const result = await client.query(
    `SELECT table_name, row_id::text AS row_id
     FROM erp_demo_seed_records
     WHERE company_id=$1`,
    [companyId],
  );
  return new Set(result.rows.map((row) => `${row.table_name}:${row.row_id}`));
}

async function listDocumentNumberColumns(client) {
  const result = await client.query(
    `SELECT DISTINCT document.table_name, document.column_name
     FROM information_schema.columns AS document
     JOIN information_schema.columns AS tenant
       ON tenant.table_schema=document.table_schema
      AND tenant.table_name=document.table_name
      AND tenant.column_name='company_id'
     JOIN information_schema.tables AS relation
       ON relation.table_schema=document.table_schema
      AND relation.table_name=document.table_name
      AND relation.table_type='BASE TABLE'
     WHERE document.table_schema='public'
       AND document.table_name LIKE 'erp_%'
       AND document.column_name = ANY($1::text[])
     ORDER BY document.table_name, document.column_name`,
    [DOCUMENT_NUMBER_COLUMNS],
  );
  return result.rows;
}

function quoteIdentifier(identifier) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
    throw new Error(`Invalid database identifier discovered during cleanup preflight: ${identifier}`);
  }
  return `"${identifier}"`;
}

async function listCompanyDocuments(client, companyId) {
  const columns = await listDocumentNumberColumns(client);
  const rows = [];
  for (const column of columns) {
    const table = quoteIdentifier(column.table_name);
    const numberColumn = quoteIdentifier(column.column_name);
    const result = await client.query(
      `SELECT id::text AS id, ${numberColumn}::text AS number
       FROM ${table}
       WHERE company_id=$1 AND ${numberColumn} IS NOT NULL`,
      [companyId],
    );
    for (const row of result.rows) {
      rows.push({ table: column.table_name, id: row.id, number: row.number });
    }
  }
  return rows;
}

async function assertDemoDocuments(client, companyId) {
  const seedRecordIds = await loadSeedRecordIds(client, companyId);
  return assertSeededDocuments(await listCompanyDocuments(client, companyId), seedRecordIds);
}

async function previewTargets(client, companyId, { forUpdate = false } = {}) {
  const seedRecordIds = await loadSeedRecordIds(client, companyId);
  const targets = [];
  for (const target of CLEANUP_TARGETS) {
    const table = quoteIdentifier(target.table);
    const keyColumn = quoteIdentifier(target.keyColumn);
    const result = await client.query(
      `SELECT id::text AS id, ${keyColumn}::text AS code
       FROM ${table}
       WHERE company_id=$1 AND ${keyColumn}=ANY($2::text[]) AND is_deleted=FALSE
       ${forUpdate ? "FOR UPDATE" : ""}`,
      [companyId, target.keys],
    );
    for (const row of result.rows) {
      if (!seedRecordIds.has(`${target.table}:${row.id}`)) {
        throw new Error(
          `Refusing cleanup: ${target.table} row ${row.id} (${row.code}) has no demo-seed provenance`,
        );
      }
      targets.push({
        table: target.table,
        id: row.id,
        code: row.code,
        action: "deactivate-demo-master-record",
      });
    }
  }
  return targets;
}

function sameTargets(first, second) {
  const stable = (targets) => targets
    .map(({ table, id, code }) => `${table}:${id}:${code}`)
    .sort()
    .join("|");
  return stable(first) === stable(second);
}

async function applyCleanup(client, company, initialTargets) {
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  try {
    await client.query("SELECT set_config('app.company_id', $1, true)", [company.id]);
    await assertDemoDocuments(client, company.id);
    const lockedTargets = await previewTargets(client, company.id, { forUpdate: true });
    if (!sameTargets(initialTargets, lockedTargets)) {
      throw new Error("Demo cleanup target rows changed after preview; cleanup aborted");
    }

    const grouped = new Map();
    for (const target of lockedTargets) {
      const ids = grouped.get(target.table) || [];
      ids.push(target.id);
      grouped.set(target.table, ids);
    }
    for (const [tableName, ids] of grouped) {
      const table = quoteIdentifier(tableName);
      await client.query(
        `UPDATE ${table}
         SET is_active=FALSE, is_deleted=TRUE, updated_at=NOW()
         WHERE company_id=$1 AND id=ANY($2::uuid[]) AND is_deleted=FALSE`,
        [company.id, ids],
      );
    }
    await client.query("COMMIT");
    return lockedTargets;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const client = await pool.connect();
  try {
    const result = await runCleanup(options, {
      findCompany: (companyCode) => findTarget(client, companyCode),
      assertDemoDocuments: async (companyId) => {
        await client.query("BEGIN READ ONLY");
        try {
          await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
          const documents = await assertDemoDocuments(client, companyId);
          await client.query("COMMIT");
          return documents;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      },
      previewTargets: async (companyId) => {
        await client.query("BEGIN READ ONLY");
        try {
          await client.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
          const targets = await previewTargets(client, companyId);
          await client.query("COMMIT");
          return targets;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      },
      backup: runBackup,
      applyCleanup: (company, targets) => applyCleanup(client, company, targets),
      onPreview: (preview) => console.log(JSON.stringify(preview, null, 2)),
    });
    if (result.touched) {
      console.log(JSON.stringify({ ok: true, companyCode: result.company.code, backup: result.backup, touched: result.touched }, null, 2));
    }
  } finally {
    client.release();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(JSON.stringify({ ok: false, error: error.message }));
    process.exitCode = 1;
  }).finally(async () => {
    await pool.end();
  });
}

module.exports = {
  assertDemoDocuments,
  assertSeededDocuments,
  parseArgs,
  runCleanup,
};
