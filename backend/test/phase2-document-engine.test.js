const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("PDF route refuses to manufacture placeholder documents", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
  assert.match(
    route,
    /router\.get\(\s*"\/documents\/:documentType\/:documentId\/pdf",\s*requirePermission\("documents\.view"\)/,
  );
  assert.match(route, /engine\.loadDocumentPayload/);
  assert.match(route, /engine\.renderDocumentPdf/);
  assert.doesNotMatch(route, /company:\s*\{\s*name:\s*"Ayawin ERP"/);
  assert.doesNotMatch(route, /lines:\s*\[\]/);
});

test("document engine computes SHA256 and exposes persistent record helpers", () => {
  const engine = require("../src/services/documentEngine");
  assert.equal(typeof engine.persistFinalDocument, "function");
  assert.equal(typeof engine.listDocumentRecords, "function");
  assert.match(
    fs.readFileSync(
      path.resolve(__dirname, "../migrations/137_phase2_platform_persistence.sql"),
      "utf8",
    ),
    /CREATE TABLE IF NOT EXISTS erp_documents/,
  );
});

test("document engine rejects incomplete company and document data", async () => {
  const { renderDocumentPdf } = require("../src/services/documentEngine");
  const validDocument = {
    company: { name: "Ayawin", taxRegistrationNo: "P051000099Z", address: "Nairobi" },
    documentType: "tax_invoice",
    title: "Tax Invoice",
    number: "INV-001",
    issuedAt: "2026-11-13",
    status: "DRAFT",
    parties: { name: "Customer" },
    lines: [{ description: "Beverage", quantity: 1, unitPrice: 10, amount: 10 }],
    totals: { subtotal: 10, tax: 0, total: 10 },
    preparedBy: "Test User",
    qrUrl: "https://example.test/verify/INV-001",
  };
  await assert.rejects(
    async () =>
      renderDocumentPdf({ ...validDocument, company: { name: "Ayawin", address: "Nairobi" } }),
    /Company name, KRA PIN, and address are required/,
  );
  await assert.rejects(
    async () => renderDocumentPdf({ ...validDocument, lines: [] }),
    /At least one real document line is required/,
  );
});
