const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("P6 migration defines shifts, rosters, performance, training, discipline, benefits and payroll loans", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "../migrations/169_p6_hr_completion.sql"),
    "utf8",
  );
  for (const table of [
    "erp_hr_shifts","erp_hr_rosters","erp_hr_timesheets","erp_hr_overtime_requests",
    "erp_appraisal_cycles","erp_appraisal_goals","erp_training_sessions","erp_training_enrolments",
    "erp_discipline_cases","erp_grievances","erp_benefit_plans","erp_benefit_enrolments",
    "erp_benefit_claims","erp_payroll_loans","erp_hr_compliance_register",
  ]) assert.match(migration, new RegExp(table));
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
});

test("P6 HR routes and UI expose performance, training, discipline, benefits and reports", () => {
  const route = fs.readFileSync(path.join(__dirname, "../src/routes/v1/hr.js"), "utf8");
  const payroll = fs.readFileSync(path.join(__dirname,"../src/routes/v1/payroll.js"),"utf8");
  const page = fs.readFileSync(path.join(__dirname,"../../src/features/hr/page.tsx"),"utf8");
  assert.match(route, /\/appraisal-cycles/);
  assert.match(route, /\/training\/sessions/);
  assert.match(route, /\/discipline\/cases/);
  assert.match(route, /\/benefits\/plans/);
  assert.match(route, /\/reports\/summary/);
  assert.match(payroll, /erp_payroll_loans/);
  assert.match(page, /Performance/);
  assert.match(page, /Training/);
  assert.match(page, /Discipline/);
  assert.match(page, /Benefits/);
});
