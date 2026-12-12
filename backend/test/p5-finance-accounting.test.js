const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P5 finance completion migration defines recurring, cheque, budget, tax, reporting and compliance tables", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/168_p5_finance_completion.sql"),
    "utf8",
  );
  for (const table of [
    "erp_recurring_journals",
    "erp_posting_rules",
    "erp_cheque_register",
    "erp_bank_statement_imports",
    "erp_budget_versions",
    "erp_tax_calendar_entries",
    "erp_expense_policies",
    "erp_recurring_expenses",
    "erp_financial_report_snapshots",
    "erp_sod_conflicts",
    "erp_access_review_snapshots",
    "erp_period_lock_logs",
  ]) assert.match(migration, new RegExp(table));
  assert.match(migration, /IFRS_FOR_SMES/);
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
});

test("P5 finance routes expose recurring journals, posting rules, cheques, tax calendar and compliance", () => {
  const finance = fs.readFileSync(path.join(__dirname, "../src/routes/v1/finance.js"), "utf8");
  const reports = fs.readFileSync(path.join(__dirname, "../src/routes/v1/reports.js"), "utf8");
  assert.match(finance, /\/recurring-journals/);
  assert.match(finance, /\/posting-rules/);
  assert.match(finance, /\/cheques/);
  assert.match(finance, /\/budget-versions/);
  assert.match(finance, /\/tax-calendar/);
  assert.match(finance, /\/compliance\/sod-conflicts/);
  assert.match(reports, /\/financial-statements/);
});
