const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("path");
const crm = require("../src/services/crmSalesService");

test("P2.1 CRM migration adds quotation revisions, visit reports and complaint audit fields", () => {
  const sql = fs.readFileSync(path.resolve(__dirname, "../migrations/153_p2_crm_completion.sql"), "utf8");
  assert.match(sql, /erp_quotation_revisions/);
  assert.match(sql, /erp_customer_visit_reports/);
  assert.match(sql, /reminder_at/);
  assert.match(sql, /created_by UUID REFERENCES erp_users/);
});

test("P2.1 CRM service exposes complaint, 360, revision and expiry operations", () => {
  assert.equal(typeof crm.listComplaints, "function");
  assert.equal(typeof crm.createComplaint, "function");
  assert.equal(typeof crm.updateComplaint, "function");
  assert.equal(typeof crm.getCustomer360, "function");
  assert.equal(typeof crm.reviseQuote, "function");
  assert.equal(typeof crm.expireQuotes, "function");
});

test("P2.1 CRM route exposes complaint and customer 360 APIs", () => {
  const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/crm.js"), "utf8");
  assert.match(route, /\/complaints/);
  assert.match(route, /\/customers\/:id\/360/);
  assert.match(route, /\/quotes\/:id\/revise/);
  assert.match(route, /\/quotes\/expire/);
});
