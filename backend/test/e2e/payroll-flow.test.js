const test = require("node:test");
const assert = require("node:assert/strict");
const { getTestContext, pool } = require("./helpers");
const payroll = require("../../src/services/payrollService");
const remittances = require("../../src/services/payrollRemittanceService");

test("E2E payroll flow: run -> payslips -> GL post", async () => {
  const ctx = await getTestContext();
  await pool.runWithTenantContext(ctx.companyId, async () => {
    await pool.query(
      `UPDATE erp_fiscal_periods SET status='open',is_deleted=FALSE
       WHERE company_id=$1 AND start_date <= '2026-12-15'::date AND end_date >= '2026-12-15'::date`,
      [ctx.companyId],
    );
  });
  const approval = require("../../src/services/approvalWorkflowService");
  await approval.ensureApprovalWorkflow({
    companyId: ctx.companyId,
    documentType: "payroll.run_approval",
    name: "P6 payroll E2E approval",
    steps: [{ stepOrder: 1, approverType: "user", approverId: ctx.reviewerId, minAmount: 0 }],
  });
  await pool.runWithTenantContext(ctx.companyId, async () => {
    const runs = await pool.query(
      "SELECT id FROM erp_payroll_runs WHERE company_id=$1 AND run_no='PR-2026-12'",
      [ctx.companyId],
    );
    for (const run of runs.rows) {
      await pool.query(
        `DELETE FROM erp_payroll_remittance_payments
         WHERE remittance_id IN (
           SELECT id FROM erp_payroll_statutory_remittances WHERE payroll_run_id=$1
         )`,
        [run.id],
      );
      await pool.query("DELETE FROM erp_payroll_statutory_remittances WHERE payroll_run_id=$1", [run.id]);
      await pool.query("DELETE FROM erp_payslips WHERE payroll_run_id=$1", [run.id]);
      await pool.query("DELETE FROM erp_payroll_runs WHERE id=$1", [run.id]);
    }
  });
  const monthResult = { rows: [{ payroll_month: "2026-12-01" }] };
  await pool.runWithTenantContext(ctx.companyId, async () => {
  const run = await payroll.runPayroll({
    companyId: ctx.companyId,
    userId: ctx.userId,
    payrollMonth: monthResult.rows[0].payroll_month,
  });
  assert.ok(run.run_id);
  assert.ok(run.employees >= 1);

  const slips = await pool.query(
    "SELECT COUNT(*)::int AS n, COALESCE(SUM(net_pay),0) AS net FROM erp_payslips WHERE payroll_run_id = $1",
    [run.run_id],
  );
  assert.ok(slips.rows[0].n >= 1);
  assert.ok(Number(slips.rows[0].net) > 0);

  await assert.rejects(
    () => payroll.approvePayrollRun({ companyId: ctx.companyId, userId: ctx.userId, runId: run.run_id }),
    /creator cannot approve|Approval is required/,
  );
  const approvalRequest = await approval.getApprovalRequestForDocument({
    companyId: ctx.companyId,
    documentType: "payroll.run_approval",
    documentId: String(run.run_id),
  });
  assert.ok(approvalRequest);
  await approval.applyApprovalActionById(
    approvalRequest.id,
    "approve",
    { id: ctx.reviewerId, role: "Finance Manager" },
    { companyId: ctx.companyId, comment: "P6 payroll E2E approval" },
  );
  const approved = await payroll.approvePayrollRun({
    companyId: ctx.companyId,
    userId: ctx.reviewerId,
    runId: run.run_id,
  });
  assert.equal(approved.status, "approved");
  const locked = await payroll.lockPayrollRun({
    companyId: ctx.companyId,
    userId: ctx.reviewerId,
    runId: run.run_id,
  });
  assert.equal(locked.status, "locked");

  const posted = await payroll.postPayrollToGl({
    companyId: ctx.companyId,
    userId: ctx.userId,
    runId: run.run_id,
  });
  assert.equal(posted.ok, true);
  assert.ok(posted.journal_id);

  const status = await pool.query("SELECT status FROM erp_payroll_runs WHERE id = $1", [
    run.run_id,
  ]);
  assert.equal(status.rows[0].status, "posted");

  const obligations = await remittances.listRemittances(ctx.companyId, run.run_id);
  assert.deepEqual(
    obligations.map((obligation) => obligation.agency_code).sort(),
    ["AHL", "KRA_PAYE", "NSSF", "SHA_SHIF"],
  );
  const obligation = obligations.find((row) => row.agency_code === "KRA_PAYE");
  assert.ok(Number(obligation.amount_due) > 0);

  const bank = await pool.query(
    `SELECT id FROM erp_chart_of_accounts
     WHERE company_id = $1 AND account_type = 'asset' AND account_code LIKE '11%'
       AND is_active = TRUE AND is_deleted = FALSE AND is_postable = TRUE
     ORDER BY account_code LIMIT 1`,
    [ctx.companyId],
  );
  assert.ok(bank.rowCount > 0);
  const payment = await remittances.createPayment({
    companyId: ctx.companyId,
    userId: ctx.userId,
    remittanceId: obligation.id,
    amount: Number(obligation.amount_due),
    paymentDate: "2026-12-15",
    bankAccountId: bank.rows[0].id,
    referenceNo: `E2E-KRA-${Date.now()}`,
  });
  await assert.rejects(
    () => remittances.postPayment({ companyId: ctx.companyId, userId: ctx.userId, paymentId: payment.id }),
    /preparer cannot approve/,
  );
  const postedRemittance = await remittances.postPayment({
    companyId: ctx.companyId,
    userId: ctx.reviewerId,
    paymentId: payment.id,
  });
  assert.equal(postedRemittance.remittance_status, "paid");

  const paidObligation = await pool.query(
    "SELECT status, amount_paid FROM erp_payroll_statutory_remittances WHERE id = $1",
    [obligation.id],
  );
  assert.equal(paidObligation.rows[0].status, "paid");
  assert.equal(Number(paidObligation.rows[0].amount_paid), Number(obligation.amount_due));
  });
});
