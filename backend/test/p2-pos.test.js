const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.4 POS migration adds tenders, movements, reports and offline fiscalisation", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/157_p2_pos_completion.sql"), "utf8");
  assert.match(sql, /erp_pos_tenders/);
  assert.match(sql, /erp_pos_till_movements/);
  assert.match(sql, /erp_pos_reports/);
  assert.match(sql, /fiscalisation_status/);
});

test("P2.4 POS routes expose split tenders, movements, reports and offline queue", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /\/pos\/tenders/);
  assert.match(route, /\/pos\/offline-queue/);
  assert.match(route, /\/pos\/till-sessions\/:id\/movement/);
  assert.match(route, /\/pos\/till-sessions\/:id\/report/);
});

test("P2.4 POS documents are supported", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /pos_receipt/);
  assert.match(engine, /x_report/);
  assert.match(engine, /z_report/);
  assert.match(engine, /till_count_sheet/);
});
