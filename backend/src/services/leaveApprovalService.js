const { assertDifferentUser, logAudit } = require("./auditService");

async function approveLeaveApplication({ client, companyId, applicationId, userId }) {
  const result = await client.query(
    `SELECT * FROM erp_leave_applications
     WHERE id=$1 AND company_id=$2 AND status='pending' AND is_deleted=FALSE FOR UPDATE`,
    [applicationId, companyId],
  );
  const application = result.rows[0];
  if (!application) throw new Error("Pending leave application not found");
  assertDifferentUser(application.created_by, userId);

  const leaveType = await client.query(
    "SELECT is_paid FROM erp_leave_types WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE",
    [application.leave_type_id, companyId],
  );
  if (!leaveType.rowCount) throw new Error("Leave type no longer exists");
  const rule = await client.query(
    `SELECT paid_leave_requires_balance,minimum_balance_days
     FROM erp_payroll_leave_rules
     WHERE company_id=$1 AND leave_type_id=$2 AND is_active=TRUE
       AND effective_from <= $3::date
     ORDER BY effective_from DESC LIMIT 1`,
    [companyId, application.leave_type_id, application.start_date],
  );
  const requiresBalance = rule.rows[0]?.paid_leave_requires_balance ?? true;
  const minimumBalance = Number(rule.rows[0]?.minimum_balance_days ?? 0);
  if (leaveType.rows[0].is_paid && requiresBalance) {
    const balance = await client.query(
      `SELECT id,balance_days FROM erp_leave_balances
       WHERE employee_id=$1 AND leave_type_id=$2 AND company_id=$3 AND is_deleted=FALSE
       FOR UPDATE`,
      [application.employee_id, application.leave_type_id, companyId],
    );
    if (!balance.rowCount) throw new Error("No leave balance is configured for this employee and leave type");
    const remainingBalance = Number(balance.rows[0].balance_days) - Number(application.days_requested);
    if (remainingBalance < minimumBalance) {
      throw new Error(`The employee must retain at least ${minimumBalance} leave days after approval`);
    }
    await client.query(
      `UPDATE erp_leave_balances SET balance_days=balance_days-$3,updated_at=NOW(),updated_by=$4
       WHERE id=$1 AND company_id=$2`,
      [balance.rows[0].id, companyId, application.days_requested, userId],
    );
  }

  await client.query(
    `UPDATE erp_leave_applications
     SET status='approved',approved_by=$3,approved_at=NOW(),updated_at=NOW(),updated_by=$3
     WHERE id=$1 AND company_id=$2`,
    [applicationId, companyId, userId],
  );
  await logAudit({
    client,
    companyId,
    userId,
    entityType: "erp_leave_applications",
    entityId: applicationId,
    action: "leave_application_approved",
    oldValues: { status: "pending" },
    newValues: { status: "approved", days_requested: Number(application.days_requested) },
  });
  return { ok: true, applicationId };
}

async function rejectLeaveApplication({ client, companyId, applicationId, userId, comment }) {
  const result = await client.query(
    `UPDATE erp_leave_applications
     SET status='rejected',updated_at=NOW(),updated_by=$3
     WHERE id=$1 AND company_id=$2 AND status='pending' AND is_deleted=FALSE
     RETURNING id`,
    [applicationId, companyId, userId],
  );
  if (!result.rowCount) throw new Error("Pending leave application not found");
  await logAudit({
    client,
    companyId,
    userId,
    entityType: "erp_leave_applications",
    entityId: applicationId,
    action: "leave_application_rejected",
    oldValues: { status: "pending" },
    newValues: { status: "rejected", comment: comment || null },
  });
  return { ok: true, applicationId };
}

module.exports = { approveLeaveApplication, rejectLeaveApplication };
