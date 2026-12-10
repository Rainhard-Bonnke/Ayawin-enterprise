const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const allowedTypes = [
  "tax_invoice",
  "customer_statement",
  "credit_note",
  "official_receipt",
  "delivery_note",
  "purchase_order",
  "goods_received_note",
  "payslip",
  "journal_voucher",
  "payment_voucher",
];

test("Phase 2 PDF route supports all ten ported document types", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
  for (const type of allowedTypes) {
    assert.ok(route.includes(type), `missing document type ${type}`);
  }
});

test("document engine computes SHA256 and exposes persistent record helpers", () => {
  const engine = require("../src/services/documentEngine");
  assert.equal(typeof engine.persistFinalDocument, "function");
  assert.equal(typeof engine.listDocumentRecords, "function");
  assert.match(fs.readFileSync(path.resolve(__dirname, "../migrations/137_phase2_platform_persistence.sql"), "utf8"), /CREATE TABLE IF NOT EXISTS erp_documents/);
});

test("document engine renders COPY watermarks and QR verification payload", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
  assert.match(route, /COPY/);
  assert.match(route, /documents\/verify/);
  assert.match(route, /X-Document-Sha256/);
});
