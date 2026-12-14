const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const engine = require("../src/services/documentEngine");

test("P1 and P2.1 document catalogue exposes required document types", () => {
  const required = [
      "credit_note",
      "customer_statement",
      "delivery_note",
      "goods_received_note",
      "journal_voucher",
      "official_receipt",
      "payment_voucher",
      "quotation",
      "customer_visit_report",
      "sales_order_confirmation",
      "proforma_invoice",
      "debit_note",
      "pick_list",
      "load_sheet",
      "proof_of_delivery",
      "route_settlement_sheet",
      "payslip",
      "purchase_order",
      "tax_invoice",
      "pos_receipt",
      "x_report",
      "z_report",
      "till_count_sheet",
      "overdue_reminder",
      "demand_letter",
      "ageing_report",
      "price_list",
      "promotion_sheet",
      "goods_return_note",
      "refund_voucher",
      "return_authorisation",
  ];
  for (const documentType of required) {
    assert.ok(engine.SUPPORTED_DOCUMENT_TYPES.has(documentType), `${documentType} should be supported`);
  }
});

test("P1 document engine renders a real PDF payload and QR verification payload", async () => {
  const pdf = await engine.renderDocumentPdf({
    company: { name: "Ayawin Test Ltd", taxRegistrationNo: "P000000000A", address: "Nairobi", contacts: "finance@example.test" },
    documentType: "tax_invoice",
    title: "Tax Invoice",
    number: "INV-TEST-1",
    issuedAt: "2026-12-11",
    status: "FINAL",
    parties: { name: "Example Customer", email: "customer@example.test", contact: "0712345678" },
    lines: [{ description: "Test product", quantity: 2, unitPrice: 500, amount: 1000 }],
    totals: { subtotal: 1000, tax: 160, total: 1160 },
    preparedBy: "Accountant",
    approvedBy: "Finance Manager",
    qrUrl: "http://localhost/api/v1/platform/documents/tax_invoice/invoice-1/verify",
  });
  assert.ok(Buffer.isBuffer(pdf));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  const payload = engine.buildQrPayload({
    type: "tax_invoice",
    id: "INV-TEST-1",
    verificationUrl: "http://localhost/api/v1/platform/documents/tax_invoice/invoice-1/verify",
  });
  assert.equal(payload, "http://localhost/api/v1/platform/documents/tax_invoice/invoice-1/verify");
  assert.match(crypto.createHash("sha256").update(pdf).digest("hex"), /^[a-f0-9]{64}$/);
});
