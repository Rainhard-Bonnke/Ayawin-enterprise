const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("migration 097 is a no-op and never targets MARTIN for data cleanup", () => {
  const migration = fs.readFileSync(path.resolve(__dirname, "../migrations/097_remove_demo_fixture_data.sql"), "utf8");
  assert.match(migration, /no-op/i);
  assert.doesNotMatch(migration, /DELETE\s+FROM|UPDATE\s+erp_|WHERE code = 'MARTIN'/i);
  assert.match(migration, /scripts\/cleanup-demo-data\.cjs/);
});

const { validateMigrationFiles, isApprovedPreviousChecksum } = require("../src/migrate");

test("migration guard accepts legacy duplicate prefixes but rejects new duplicate prefixes", async () => {
  await assert.doesNotReject(() => validateMigrationFiles([
    "046_customer_credit_note_refunds.sql",
    "046_delivery_proof_track.sql",
    "066_pos_delivery_permission.sql",
    "066_posted_journal_line_insert_guard.sql",
    "099_document_attachments.sql",
    "099_employee_user_link_unique.sql",
    "137_phase2.sql",
  ]));
  await assert.rejects(() => validateMigrationFiles(["137_phase2_a.sql", "137_phase2_b.sql"]), /Unexpected duplicate migration numeric prefix 137/);
  await assert.rejects(() => validateMigrationFiles(["046_customer_credit_note_refunds.sql", "046_delivery_proof_track.sql", "046_extra.sql"]), /Unexpected duplicate migration numeric prefix 046/);
  await assert.rejects(() => validateMigrationFiles(["phase2.sql"]), /numeric prefix/);
});

test("migration 097 recognizes the destructive versions shipped in repository history", () => {
  assert.equal(
    isApprovedPreviousChecksum("097_remove_demo_fixture_data.sql", "75e1188c8b3ed633b3b6c6f225513c58c96f1d483b542696c7b9490d124a39b5"),
    true,
  );
  assert.equal(
    isApprovedPreviousChecksum("097_remove_demo_fixture_data.sql", "a634fb7ae987697796ae333b68e5796475f0953130fc4ae9e9e46a8027607e9b"),
    true,
  );
});

test("applied migration rows without checksums are backfilled from shipped migration content", async () => {
  const { backfillMissingChecksums } = require("../src/migrate");
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes("SELECT name FROM erp_schema_migrations")) {
        return { rows: [{ name: "001_foundation.sql" }] };
      }
      return { rowCount: 1, rows: [] };
    },
  };
  await backfillMissingChecksums(client, new Map([["001_foundation.sql", "sha256-value"]]));
  assert.deepEqual(calls[1].values, ["001_foundation.sql", "sha256-value"]);
  assert.match(calls[1].sql, /WHERE name = \$1 AND checksum IS NULL/);
});

test("applied migration rows without a source migration fail closed", async () => {
  const { backfillMissingChecksums } = require("../src/migrate");
  const client = {
    async query(sql) {
      if (sql.includes("SELECT name FROM erp_schema_migrations")) {
        return { rows: [{ name: "000_missing.sql" }] };
      }
      return { rowCount: 0, rows: [] };
    },
  };
  await assert.rejects(() => backfillMissingChecksums(client, new Map()), /has no shipped migration file/);
});

test("migration SQL guard rejects deleting business rows from an existing table", () => {
  const { validateMigrationSql } = require("../scripts/check-migrations.cjs");
  assert.throws(
    () => validateMigrationSql("DELETE FROM erp_customer_invoices WHERE company_id = 'x';", "140_bad.sql"),
    /may not delete existing business rows/i,
  );
});

test("migration SQL guard rejects hiding business rows from an existing table", () => {
  const { validateMigrationSql } = require("../scripts/check-migrations.cjs");
  assert.throws(
    () => validateMigrationSql("UPDATE erp_employees SET is_deleted = TRUE WHERE company_id = 'x';", "140_bad.sql"),
    /may not hide existing business rows/i,
  );
});

test("migration SQL guard allows cleanup confined to tables created by that migration", () => {
  const { validateMigrationSql } = require("../scripts/check-migrations.cjs");
  assert.doesNotThrow(() => validateMigrationSql(`
    CREATE TABLE erp_migration_work (id UUID PRIMARY KEY, is_deleted BOOLEAN);
    INSERT INTO erp_migration_work VALUES ('00000000-0000-0000-0000-000000000001', FALSE);
    DELETE FROM erp_migration_work;
  `, "140_safe.sql"));
});

test("demo cleanup requires an explicit company and defaults to dry run", () => {
  const { parseArgs } = require("../scripts/cleanup-demo-data.cjs");
  assert.deepEqual(parseArgs(["--company=martin"]), {
    companyCode: "MARTIN",
    confirm: false,
    dryRun: true,
  });
  assert.throws(() => parseArgs(["--confirm"]), /company code/i);
  assert.throws(() => parseArgs(["--company=MARTIN", "--company=OTHER"]), /company code/i);
});

test("demo cleanup refuses documents without seed provenance", () => {
  const { assertSeededDocuments } = require("../scripts/cleanup-demo-data.cjs");
  assert.throws(
    () => assertSeededDocuments(
      [{ table: "erp_customer_invoices", id: "invoice-1", number: "INV-2026-0001" }],
      new Set(),
    ),
    /not verified as demo-seed records/i,
  );
});

test("demo cleanup dry run previews without backup or mutation", async () => {
  const { runCleanup } = require("../scripts/cleanup-demo-data.cjs");
  const events = [];
  const result = await runCleanup({ companyCode: "MARTIN", confirm: false }, {
    async findCompany() { events.push("company"); return { id: "company-1", code: "MARTIN" }; },
    async assertDemoDocuments() { events.push("verify"); return []; },
    async previewTargets() { events.push("preview"); return [{ table: "erp_customers", id: "customer-1" }]; },
    async backup() { events.push("backup"); return { path: "backup.sql" }; },
    async applyCleanup() { events.push("mutate"); },
  });
  assert.equal(result.mode, "dry-run");
  assert.deepEqual(events, ["company", "verify", "preview"]);
});

test("confirmed demo cleanup backs up before mutation", async () => {
  const { runCleanup } = require("../scripts/cleanup-demo-data.cjs");
  const events = [];
  const result = await runCleanup({ companyCode: "MARTIN", confirm: true }, {
    async findCompany() { events.push("company"); return { id: "company-1", code: "MARTIN" }; },
    async assertDemoDocuments() { events.push("verify"); return []; },
    async previewTargets() { events.push("preview"); return [{ table: "erp_customers", id: "customer-1" }]; },
    async backup() { events.push("backup"); return { path: "backup.sql" }; },
    async applyCleanup() { events.push("mutate"); },
  });
  assert.equal(result.mode, "confirmed");
  assert.deepEqual(events, ["company", "verify", "preview", "backup", "mutate"]);
});

test("confirmed demo cleanup aborts when backup fails", async () => {
  const { runCleanup } = require("../scripts/cleanup-demo-data.cjs");
  const events = [];
  await assert.rejects(() => runCleanup({ companyCode: "MARTIN", confirm: true }, {
    async findCompany() { return { id: "company-1", code: "MARTIN" }; },
    async assertDemoDocuments() { return []; },
    async previewTargets() { return [{ table: "erp_customers", id: "customer-1" }]; },
    async backup() { events.push("backup"); throw new Error("backup failed"); },
    async applyCleanup() { events.push("mutate"); },
  }), /backup failed/);
  assert.deepEqual(events, ["backup"]);
});

test("demo cleanup does not mutate if any document is not verified as a seed", async () => {
  const { runCleanup } = require("../scripts/cleanup-demo-data.cjs");
  const events = [];
  await assert.rejects(() => runCleanup({ companyCode: "MARTIN", confirm: true }, {
    async findCompany() { return { id: "company-1", code: "MARTIN" }; },
    async assertDemoDocuments() { events.push("verify"); throw new Error("non-demo document found"); },
    async previewTargets() { events.push("preview"); return []; },
    async backup() { events.push("backup"); return { path: "backup.sql" }; },
    async applyCleanup() { events.push("mutate"); },
  }), /non-demo document found/);
  assert.deepEqual(events, ["verify"]);
});

test("database backups honor DATABASE_URL without placing credentials in arguments", () => {
  const { buildBackupConfig } = require("../scripts/backup-db.cjs");
  const config = buildBackupConfig({
    DATABASE_URL: "postgres://erp_user:private-pass@db.example.test:5433/ayawin?sslmode=require",
  });
  assert.ok(config.args.includes("db.example.test"));
  assert.ok(config.args.includes("5433"));
  assert.ok(config.args.includes("ayawin"));
  assert.equal(config.env.PGPASSWORD, "private-pass");
  assert.equal(config.env.PGSSLMODE, "require");
  assert.ok(config.args.every((arg) => !String(arg).includes("private-pass")));
});

test("database backup refuses to guess connection settings", () => {
  const { buildBackupConfig } = require("../scripts/backup-db.cjs");
  assert.throws(() => buildBackupConfig({}), /explicit database connection settings/i);
});

test("demo seeding records only rows inserted during the current seed run", () => {
  const { newlyInsertedSeedRows } = require("../scripts/demo-seed-manifest.cjs");
  assert.deepEqual(
    newlyInsertedSeedRows(["existing-row"], [{ id: "existing-row" }, { id: "new-row" }]),
    [{ id: "new-row" }],
  );
});

test("demo seed provenance is tenant-scoped in its migration", () => {
  const migration = fs.readFileSync(
    path.resolve(__dirname, "../migrations/144_demo_seed_provenance.sql"),
    "utf8",
  );
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /current_setting\('app\.company_id'/);
});
