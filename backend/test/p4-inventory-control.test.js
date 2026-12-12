const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P4 inventory completion migration defines master, plans, expiry and cost controls", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/165_p4_inventory_control_completion.sql"),
    "utf8",
  );
  assert.match(migration, /erp_item_barcodes/);
  assert.match(migration, /erp_item_uom_conversions/);
  assert.match(migration, /erp_item_warehouse_levels/);
  assert.match(migration, /erp_stocktake_plans/);
  assert.match(migration, /erp_expiry_actions/);
  assert.match(migration, /erp_inventory_cost_adjustments/);
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
});

test("P4 inventory routes expose barcodes, levels, expiry, plans and reports", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/v1/inventory.js"), "utf8");
  assert.match(route, /\/item-barcodes/);
  assert.match(route, /\/item-warehouse-levels/);
  assert.match(route, /\/expiry-dashboard/);
  assert.match(route, /\/stocktake-plans/);
  assert.match(route, /\/cost-adjustments/);
  assert.match(route, /\/reports/);
});
