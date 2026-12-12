const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P7 migration defines restore, UAT, load, privacy and breach records", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/170_p7_production_readiness.sql"),
    "utf8",
  );
  for (const table of [
    "erp_p7_restore_drills",
    "erp_p7_uat_signoffs",
    "erp_p7_load_test_runs",
    "erp_p7_data_subject_requests",
    "erp_p7_breach_records",
  ]) assert.match(migration, new RegExp(table));
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
});

test("P7 platform routes expose restore, UAT, load and privacy evidence", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/v1/platform.js"), "utf8");
  assert.match(route, /\/production\/restore-drills/);
  assert.match(route, /\/production\/uat-signoffs/);
  assert.match(route, /\/production\/load-test-runs/);
  assert.match(route, /\/privacy\/data-subject-requests/);
  assert.match(route, /\/privacy\/breach-records/);
});

test("P7 official provider and operational evidence documents exist", () => {
  const eTimsNotes = fs.readFileSync(
    path.join(__dirname, "../docs/integrations/etims-SPEC-NOTES.md"),
    "utf8",
  );
  const mpesaNotes = fs.readFileSync(
    path.join(__dirname, "../docs/integrations/daraja-SPEC-NOTES.md"),
    "utf8",
  );
  const dr = fs.readFileSync(path.join(__dirname, "../../docs/DR.md"), "utf8");
  assert.match(eTimsNotes, /saveItem/);
  assert.match(eTimsNotes, /savePurchase/);
  assert.match(eTimsNotes, /saveStockMaster/);
  assert.match(mpesaNotes, /196\.201\.214\.200/);
  assert.match(dr, /Restore drill|restore drill/i);
});
