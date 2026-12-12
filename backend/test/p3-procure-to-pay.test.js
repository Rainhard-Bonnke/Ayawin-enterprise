const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P3 supplier onboarding and RFQ completion migration is present", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/163_p3_procure_to_pay_completion.sql"),
    "utf8",
  );
  assert.match(migration, /onboarding_status/);
  assert.match(migration, /compliance_certificate_expiry/);
  assert.match(migration, /withholding_tax_category/);
  assert.match(migration, /erp_rfq_headers/);
  assert.match(migration, /erp_rfq_quotes/);
  assert.match(migration, /erp_purchase_order_amendments/);
});

test("P3 supplier and RFQ APIs and screen are wired", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/v1/procurement.js"), "utf8");
  const rfqPage = fs.readFileSync(
    path.join(__dirname, "../../src/routes/_app.procurement.rfq.tsx"),
    "utf8",
  );
  assert.match(route, /\/suppliers\/:id\/approve/);
  assert.match(route, /\/rfqs/);
  assert.match(route, /minimum_quotes/);
  assert.match(route, /\/purchase-orders\/:id\/amend/);
  assert.match(rfqPage, /Requests for quotation/);
  assert.match(rfqPage, /Minimum quotes/);
});
