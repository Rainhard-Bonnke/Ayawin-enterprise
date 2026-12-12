const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P2.2 migration adds order versions and amendment history", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/154_p2_sales_order_versioning.sql"), "utf8");
  assert.match(sql, /version_no INTEGER/);
  assert.match(sql, /cancel_reason TEXT/);
  assert.match(sql, /erp_sales_order_amendments/);
  assert.match(sql, /erp_sales_backorders/);
});

test("P2.2 migration adds posted debit note records", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/155_p2_sales_documents.sql"), "utf8");
  assert.match(sql, /erp_sales_debit_notes/);
  assert.match(sql, /debit_note_no/);
  assert.match(sql, /journal_id UUID/);
});

test("P2.2 sales routes require cancellation reason and expose amendments and debit notes", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/sales.js"), "utf8");
  assert.match(route, /orders\/:id\/amend/);
  assert.match(route, /cancelSalesOrder/);
  assert.match(route, /reason: req\.body\?\.reason/);
  assert.match(route, /debit-notes/);
});

test("P2.2 document engine includes sales order, proforma and debit-note types", () => {
  const engine = fs.readFileSync(path.resolve(__dirname, "../src/services/documentEngine.js"), "utf8");
  assert.match(engine, /sales_order_confirmation/);
  assert.match(engine, /proforma_invoice/);
  assert.match(engine, /debit_note/);
});
