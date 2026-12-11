const pool = require("../db");
const { normalizeExpenseClaimInput } = require("./expenseManagementService");
const gl = require("./glPostingService");
const { persistApprovalRequest } = require("./approvalWorkflowService");

function isCalendarDate(value) {
  const date = String(value || "");
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null;
  return Boolean(parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date);
}

async function listCategories(companyId, db = pool) {
  const result = await db.query(
    `SELECT id,code,name,receipt_required,per_claim_limit
     FROM erp_expense_categories
     WHERE company_id=$1 AND is_active=TRUE AND is_deleted=FALSE
     ORDER BY name`,
    [companyId],
  );
  return result.rows;
}

async function assertClaimExists(companyId, claimId, db = pool) {
  const result = await db.query(
    `SELECT id,requested_by,status FROM erp_expense_claims
     WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE`,
    [claimId, companyId],
  );
  if (!result.rowCount) throw new Error("Expense claim not found");
  return result.rows[0];
}

async function listClaims(companyId, db = pool) {
  const result = await db.query(
    `SELECT claim.id,claim.requested_by,claim.claim_date::text AS date,claim.description,
            claim.total_amount AS amount,claim.status,claim.approval_journal_id,
            claim.payment_journal_id,claim.decision_note,claim.reviewed_by,
            employee.first_name || ' ' || employee.last_name AS employee,
            COALESCE(category.name,'General') AS category,
            (SELECT COUNT(*)::int FROM erp_document_attachments attachment
             WHERE attachment.company_id=claim.company_id
               AND attachment.document_type='finance.expense_claim'
               AND attachment.document_id=claim.id::text
               AND attachment.deleted_at IS NULL) AS attachment_count
     FROM erp_expense_claims claim
     JOIN erp_employees employee
       ON employee.id=claim.employee_id AND employee.company_id=claim.company_id
     LEFT JOIN LATERAL (
       SELECT expense_category.name
       FROM erp_expense_claim_lines line
       JOIN erp_expense_categories expense_category
         ON expense_category.id=line.category_id AND expense_category.company_id=line.company_id
       WHERE line.claim_id=claim.id AND line.company_id=claim.company_id
       ORDER BY line.created_at,line.id LIMIT 1
     ) category ON TRUE
     WHERE claim.company_id=$1 AND claim.is_deleted=FALSE
     ORDER BY claim.claim_date DESC,claim.created_at DESC`,
    [companyId],
  );
  return result.rows;
}

async function getSummary(companyId, db = pool) {
  const [claims, budgets] = await Promise.all([
    listClaims(companyId, db),
    db.query(
      `SELECT category.name AS category,budget.allocated,
              COALESCE(SUM(claim_line.amount) FILTER (
                WHERE claim.status IN ('submitted','approved','paid')
                  AND EXTRACT(YEAR FROM claim.claim_date)=budget.fiscal_year
              ),0) AS used
       FROM erp_expense_budgets budget
       JOIN erp_expense_categories category
         ON category.id=budget.category_id AND category.company_id=budget.company_id
       LEFT JOIN erp_expense_claim_lines claim_line
         ON claim_line.category_id=category.id AND claim_line.company_id=category.company_id
       LEFT JOIN erp_expense_claims claim
         ON claim.id=claim_line.claim_id AND claim.company_id=claim_line.company_id
       WHERE budget.company_id=$1 AND budget.fiscal_year=EXTRACT(YEAR FROM CURRENT_DATE)::int
         AND budget.is_deleted=FALSE AND category.is_deleted=FALSE
       GROUP BY category.name,budget.allocated
       ORDER BY category.name`,
      [companyId],
    ),
  ]);
  const submitted = claims.filter((claim) => claim.status !== "rejected");
  const approved = claims.filter((claim) => claim.status === "approved" || claim.status === "paid");
  const pending = claims.filter((claim) => claim.status === "submitted");
  const rejectedCount = claims.filter((claim) => claim.status === "rejected").length;
  const adherence = claims.length ? Math.max(0, 100 - rejectedCount * 6) : 100;
  return {
    summary: [
      { label: "Claims submitted", value: submitted.length, tone: "blue" },
      { label: "Approved", value: approved.length, tone: "emerald" },
      { label: "Pending amount", value: pending.reduce((sum, claim) => sum + Number(claim.amount || 0), 0), tone: "amber" },
      { label: "Policy adherence", value: adherence, tone: "slate" },
    ],
    claims,
    budgets: budgets.rows.map((row) => ({
      category: row.category,
      allocated: Number(row.allocated),
      used: Number(row.used),
      remaining: Number(row.allocated) - Number(row.used),
    })),
    status: adherence >= 90 ? "Within policy" : "Review required",
  };
}

async function createClaim({ companyId, userId, payload }) {
  const normalized = normalizeExpenseClaimInput(payload);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const employee = await client.query(
      `SELECT id FROM erp_employees
       WHERE company_id=$1 AND user_id=$2 AND is_active=TRUE AND is_deleted=FALSE
       ORDER BY updated_at DESC LIMIT 1 FOR UPDATE`,
      [companyId, userId],
    );
    if (!employee.rowCount) throw new Error("An active employee record is required to submit an expense claim");
    const currency = await client.query(
      "SELECT code FROM erp_currencies WHERE code=$1 AND is_active=TRUE",
      [normalized.currency_code],
    );
    if (!currency.rowCount) throw new Error("Expense claim currency is not active");
    const categoryIds = [...new Set(normalized.lines.map((line) => line.category_id))];
    const categories = await client.query(
      `SELECT id,per_claim_limit FROM erp_expense_categories
       WHERE company_id=$1 AND id=ANY($2::uuid[]) AND is_active=TRUE AND is_deleted=FALSE`,
      [companyId, categoryIds],
    );
    if (categories.rowCount !== categoryIds.length) throw new Error("Every expense line must use an active company category");
    const categoryById = new Map(categories.rows.map((row) => [String(row.id), row]));
    for (const line of normalized.lines) {
      const limit = categoryById.get(String(line.category_id)).per_claim_limit;
      if (limit != null && Number(line.amount) > Number(limit)) {
        throw new Error(`Expense line exceeds the category claim limit of ${Number(limit).toFixed(2)}`);
      }
    }

    const claim = await client.query(
      `INSERT INTO erp_expense_claims
       (company_id,employee_id,requested_by,claim_date,description,currency_code,total_amount,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'submitted') RETURNING *`,
      [companyId, employee.rows[0].id, userId, normalized.claim_date, normalized.description,
        normalized.currency_code, normalized.total_amount],
    );
    for (const line of normalized.lines) {
      await client.query(
        `INSERT INTO erp_expense_claim_lines
         (company_id,claim_id,category_id,description,amount,cost_centre)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [companyId, claim.rows[0].id, line.category_id, line.description, line.amount, line.cost_centre],
      );
    }
    await persistApprovalRequest({
      companyId,
      documentType: "finance.expense_claim",
      documentId: String(claim.rows[0].id),
      requestedBy: userId,
      amount: normalized.total_amount,
    }, client);
    await client.query("COMMIT");
    return claim.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function applyApprovalTransition({ client, request, actorId }) {
  const actionComment = request.actions?.at(-1)?.comment || null;
  const claimResult = await client.query(
    `SELECT claim.*,employee.branch_id
     FROM erp_expense_claims claim
     JOIN erp_employees employee
       ON employee.id=claim.employee_id AND employee.company_id=claim.company_id
     WHERE claim.id=$1 AND claim.company_id=$2 AND claim.is_deleted=FALSE
     FOR UPDATE OF claim`,
    [request.documentId, request.companyId],
  );
  const claim = claimResult.rows[0];
  if (!claim || claim.status !== "submitted") throw new Error("Expense claim is no longer awaiting approval");
  if (request.status === "rejected") {
    await client.query(
      `UPDATE erp_expense_claims
       SET status='rejected',decision_note=$3,reviewed_by=$4,reviewed_at=NOW(),updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='submitted'`,
      [claim.id, request.companyId, actionComment, actorId],
    );
    return;
  }
  if (request.status !== "approved") return;

  const lines = await client.query(
    `SELECT line.*,category.expense_account_id,category.receipt_required
     FROM erp_expense_claim_lines line
     JOIN erp_expense_categories category
       ON category.id=line.category_id AND category.company_id=line.company_id
     WHERE line.claim_id=$1 AND line.company_id=$2
     ORDER BY line.id`,
    [claim.id, request.companyId],
  );
  if (!lines.rowCount) throw new Error("Expense claim has no posting lines");
  if (lines.rows.some((line) => line.receipt_required)) {
    const receipt = await client.query(
      `SELECT id FROM erp_document_attachments
       WHERE company_id=$1 AND document_type='finance.expense_claim'
         AND document_id=$2 AND deleted_at IS NULL LIMIT 1`,
      [request.companyId, String(claim.id)],
    );
    if (!receipt.rowCount) throw new Error("A receipt attachment is required before approving this expense claim");
  }
  const expenseAccounts = await client.query(
    `SELECT id FROM erp_chart_of_accounts
     WHERE company_id=$1 AND account_code='6300' AND is_active=TRUE
       AND is_postable=TRUE AND is_deleted=FALSE LIMIT 1`,
    [request.companyId],
  );
  if (!expenseAccounts.rowCount) throw new Error("General employee expense account 6300 is missing or not postable");
  const payable = await client.query(
    `SELECT id FROM erp_chart_of_accounts
     WHERE company_id=$1 AND account_code='2180' AND is_active=TRUE
       AND is_postable=TRUE AND is_deleted=FALSE LIMIT 1`,
    [request.companyId],
  );
  if (!payable.rowCount) throw new Error("Employee reimbursement payable account 2180 is missing or not postable");
  const journalLines = lines.rows.map((line) => ({
    account_id: line.expense_account_id || expenseAccounts.rows[0].id,
    debit: Number(line.amount),
    credit: 0,
    description: line.description,
    cost_centre: line.cost_centre || null,
  }));
  journalLines.push({
    account_id: payable.rows[0].id,
    debit: 0,
    credit: Number(claim.total_amount),
    description: `Expense reimbursement payable: ${claim.description}`,
  });
  const journal = await gl.createJournalInTransaction(client, {
    companyId: request.companyId,
    userId: actorId,
    entryDate: claim.claim_date,
    branchId: claim.branch_id,
    currencyCode: claim.currency_code,
    referenceNo: String(claim.id),
    description: `Expense claim: ${claim.description}`,
    source: "expense_claim",
    lines: journalLines,
  });
  await gl.postJournalInTransaction(client, { journalId: journal.id, companyId: request.companyId, userId: actorId });
  await client.query(
    `UPDATE erp_expense_claims
     SET status='approved',approval_journal_id=$3,decision_note=$4,
         reviewed_by=$5,reviewed_at=NOW(),updated_at=NOW()
     WHERE id=$1 AND company_id=$2 AND status='submitted'`,
    [claim.id, request.companyId, journal.id, actionComment, actorId],
  );
}

async function reimburseClaim({ companyId, userId, claimId, paymentDate, paymentReference, bankAccountId }) {
  if (!isCalendarDate(paymentDate)) throw new Error("Enter a valid payment date");
  if (!String(paymentReference || "").trim() || String(paymentReference).trim().length > 120) {
    throw new Error("Enter a payment reference up to 120 characters");
  }
  if (!bankAccountId) throw new Error("Choose a cash or bank account");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const claimResult = await client.query(
      `SELECT * FROM erp_expense_claims
       WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE AND status='approved'
       FOR UPDATE`,
      [claimId, companyId],
    );
    const claim = claimResult.rows[0];
    if (!claim) throw new Error("Approved expense claim not found");
    if (String(claim.requested_by) === String(userId) || String(claim.reviewed_by) === String(userId)) {
      throw new Error("The claimant and approval reviewer cannot reimburse this claim");
    }
    const bank = await client.query(
      `SELECT id FROM erp_chart_of_accounts WHERE id=$1 AND company_id=$2
       AND account_type='asset' AND is_active=TRUE AND is_postable=TRUE AND is_deleted=FALSE`,
      [bankAccountId, companyId],
    );
    if (!bank.rowCount) throw new Error("Choose an active, postable bank or cash account");
    const payable = await client.query(
      `SELECT id FROM erp_chart_of_accounts WHERE company_id=$1 AND account_code='2180'
       AND is_active=TRUE AND is_postable=TRUE AND is_deleted=FALSE LIMIT 1`,
      [companyId],
    );
    if (!payable.rowCount) throw new Error("Employee reimbursement payable account 2180 is missing or not postable");
    const journal = await gl.createJournalInTransaction(client, {
      companyId,
      userId,
      entryDate: paymentDate,
      currencyCode: claim.currency_code,
      referenceNo: paymentReference,
      description: `Expense claim reimbursement: ${claim.description}`,
      source: "expense_claim_payment",
      lines: [
        { account_id: payable.rows[0].id, debit: Number(claim.total_amount), credit: 0, description: "Clear employee reimbursement payable" },
        { account_id: bankAccountId, debit: 0, credit: Number(claim.total_amount), description: "Expense claim reimbursement" },
      ],
    });
    await gl.postJournalInTransaction(client, { journalId: journal.id, companyId, userId });
    const updated = await client.query(
      `UPDATE erp_expense_claims
       SET status='paid',paid_at=$3,payment_reference=$4,payment_journal_id=$5,updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='approved' RETURNING *`,
      [claimId, companyId, paymentDate, paymentReference, journal.id],
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  listCategories,
  assertClaimExists,
  listClaims,
  getSummary,
  createClaim,
  applyApprovalTransition,
  reimburseClaim,
};
