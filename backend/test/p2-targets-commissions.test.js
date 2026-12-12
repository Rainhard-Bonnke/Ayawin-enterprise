const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.8 migration adds target versions and commission payroll fields", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/161_p2_targets_commissions_completion.sql"),
    "utf8",
  );
  assert.match(migration, /erp_sales_target_versions/);
  assert.match(migration, /target_quantity/);
  assert.match(migration, /payroll_run_id/);
  assert.match(migration, /clawback_amount/);
});

test("P2.8 routes expose statement and target APIs", () => {
  const route = fs.readFileSync(
    path.join(__dirname, "../src/routes/v1/crm.js"),
    "utf8",
  );
  assert.match(route, /\/sales-targets/);
  assert.match(route, /\/commission-plans/);
  assert.match(route, /\/commission-statements/);
  assert.match(route, /createCommissionStatement/);
});
