const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.5 migration persists goods returns and refunds", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/158_p2_sales_returns_completion.sql"), "utf8");
  assert.match(sql, /erp_sales_goods_return_notes/);
  assert.match(sql, /erp_sales_return_lines/);
  assert.match(sql, /erp_sales_refunds/);
  assert.match(sql, /approved_by/);
});

test("P2.5 routes expose receive, inspect and refund workflows", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /\/returns\/:id\/receive/);
  assert.match(route, /\/returns\/:id\/inspect/);
  assert.match(route, /\/returns\/:id\/refund/);
});

test("P2.5 document engine includes return and refund documents", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /return_authorisation/);
  assert.match(engine, /goods_return_note/);
  assert.match(engine, /refund_voucher/);
});
