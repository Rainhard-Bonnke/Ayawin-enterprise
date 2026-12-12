const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.6 migration persists collectors, dunning schedules and credit reviews", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/159_p2_receivables_completion.sql"), "utf8");
  assert.match(sql, /erp_receivable_collectors/);
  assert.match(sql, /erp_dunning_schedules/);
  assert.match(sql, /erp_credit_reviews/);
  assert.match(sql, /credit_hold_reason/);
});

test("P2.6 receivables routes expose receipt, schedule, collector and credit review workflows", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /receivables\/receipts/);
  assert.match(route, /receivables\/allocate/);
  assert.match(route, /receivables\/collectors/);
  assert.match(route, /receivables\/dunning-schedules/);
  assert.match(route, /receivables\/credit-reviews/);
});

test("P2.6 document engine includes receivable documents", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /overdue_reminder/);
  assert.match(engine, /demand_letter/);
  assert.match(engine, /ageing_report/);
});
