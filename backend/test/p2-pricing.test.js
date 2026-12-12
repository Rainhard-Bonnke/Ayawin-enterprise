const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.7 migration adds price-list versions and promotion approvals", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/160_p2_pricing_completion.sql"), "utf8");
  assert.match(sql, /erp_price_list_versions/);
  assert.match(sql, /approved_by/);
  assert.match(sql, /usage_count/);
});

test("P2.7 routes expose price lists, promotions and approval", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /\/price-lists/);
  assert.match(route, /\/promotions/);
  assert.match(route, /\/promotions\/:id\/approve/);
});

test("P2.7 document engine includes price and promotion documents", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /price_list/);
  assert.match(engine, /promotion_sheet/);
});
