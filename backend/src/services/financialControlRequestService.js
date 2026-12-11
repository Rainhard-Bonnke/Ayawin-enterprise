const pool = require("../db");
const { persistApprovalRequest } = require("./approvalWorkflowService");
const { logAudit } = require("./auditService");
const gl = require("./glPostingService");
const { ACCOUNT_CODES } = require("./accountCodes");
const { toMinorUnits } = require("../lib/money");

const REQUEST_TYPES = Object.freeze({
  badDebtWriteoff: {
    value: "bad_debt_writeoff",
    documentType: "sales.bad_debt_writeoff",
  },
  pettyCashReplenishment: {
    value: "petty_cash_replenishment",
    documentType: "finance.petty_cash_replenishment",
  },
});

function getRequestType(type) {
  const requestType = Object.values(REQUEST_TYPES).find((candidate) => candidate.value === type);
  if (!requestType) throw new Error("Unsupported financial control request");
  return requestType;
}

function validateAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Amount must be greater than zero");
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

async function validatePostingAccount(client, { companyId, accountId, accountType }) {
  const result = await client.query(
    `SELECT id, account_code, account_name
     FROM erp_chart_of_accounts
     WHERE id=$1 AND company_id=$2 AND account_type=$3
       AND is_active=TRUE AND is_postable=TRUE AND is_deleted=FALSE`,
    [accountId, companyId, accountType],
  );
  if (!result.rowCount) throw new Error(`Select an active, postable ${accountType} account in this company`);
  return result.rows[0];
}

async function createRequest({
  companyId,
  userId,
  requestType,
  invoiceId = null,
  debitAccountId,
  creditAccountId,
  amount,
  referenceNo = null,
  description,
}) {
  const type = getRequestType(requestType);
  const value = validateAmount(amount);
  const note = String(description || "").trim().slice(0, 1000);
  if (!note) throw new Error("Enter a description for the request");
  if (!debitAccountId || !creditAccountId || String(debitAccountId) === String(creditAccountId)) {
    throw new Error("Select different debit and credit accounts");
  }
  if (type.value === REQUEST_TYPES.badDebtWriteoff.value && !invoiceId) {
    throw new Error("Select an open customer invoice");
  }
  if (type.value === REQUEST_TYPES.pettyCashReplenishment.value && invoiceId) {
    throw new Error("Petty cash replenishment cannot reference an invoice");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const debitAccountType = type.value === REQUEST_TYPES.badDebtWriteoff.value ? "expense" : "asset";
    await validatePostingAccount(client, { companyId, accountId: debitAccountId, accountType: debitAccountType });
    const creditAccount = await validatePostingAccount(client, {
      companyId,
      accountId: creditAccountId,
      accountType: "asset",
    });

    if (type.value === REQUEST_TYPES.badDebtWriteoff.value) {
      if (creditAccount.account_code !== ACCOUNT_CODES.accountsReceivable) {
        throw new Error("Bad-debt write-offs must credit the accounts receivable control account");
      }
      const invoiceResult = await client.query(
        `SELECT id, invoice_no, total_amount, amount_paid, credited_amount, written_off_amount, status
         FROM erp_customer_invoices
         WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE
         FOR UPDATE`,
        [invoiceId, companyId],
      );
      const invoice = invoiceResult.rows[0];
      if (!invoice || !["posted", "partial", "overdue"].includes(invoice.status)) {
        throw new Error("Select an open posted invoice from this company");
      }
      const reserved = await client.query(
        `SELECT COALESCE(SUM(amount),0) AS amount
         FROM erp_financial_control_requests
         WHERE company_id=$1 AND invoice_id=$2 AND request_type='bad_debt_writeoff'
           AND status='pending_approval'`,
        [companyId, invoiceId],
      );
      const outstandingMinor = toMinorUnits(invoice.total_amount)
        - toMinorUnits(invoice.amount_paid || 0)
        - toMinorUnits(invoice.credited_amount || 0)
        - toMinorUnits(invoice.written_off_amount || 0);
      const availableMinor = outstandingMinor - toMinorUnits(reserved.rows[0].amount || 0);
      if (toMinorUnits(value) > availableMinor) {
        throw new Error(`Write-off exceeds the unreserved invoice balance for ${invoice.invoice_no}`);
      }
    } else if (!String(creditAccount.account_code).startsWith("11")) {
      throw new Error("Petty-cash source must be a cash or bank ledger account (code 11xx)");
    }

    const inserted = await client.query(
      `INSERT INTO erp_financial_control_requests
         (company_id,request_type,invoice_id,debit_account_id,credit_account_id,amount,reference_no,description,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [companyId, type.value, invoiceId, debitAccountId, creditAccountId, value,
        String(referenceNo || "").trim().slice(0, 120) || null, note, userId],
    );
    const request = inserted.rows[0];
    const approval = await persistApprovalRequest({
      companyId,
      documentType: type.documentType,
      documentId: String(request.id),
      requestedBy: userId,
      amount: value,
    }, client);
    if (approval.status !== "pending") throw new Error("The approval request could not be started");
    await logAudit({
      client,
      companyId,
      userId,
      entityType: "erp_financial_control_requests",
      entityId: request.id,
      action: `${type.value}_submitted_for_approval`,
      newValues: {
        request_type: type.value,
        invoice_id: invoiceId,
        debit_account_id: debitAccountId,
        credit_account_id: creditAccountId,
        amount: value,
        approval_request_id: approval.id,
      },
    });
    await client.query("COMMIT");
    return { ...request, approval_request: approval };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function listRequests(companyId, requestType) {
  const type = getRequestType(requestType);
  const result = await pool.query(
    `SELECT request.*,
            invoice.invoice_no,
            debit.account_code AS debit_account_code,
            debit.account_name AS debit_account_name,
            credit.account_code AS credit_account_code,
            credit.account_name AS credit_account_name,
            COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', approval.id,
                'document_type', approval.document_type,
                'status', approval.status,
                'actions', approval.actions
              ) ORDER BY approval.requested_at)
              FROM erp_approval_requests approval
              WHERE approval.company_id=request.company_id
                AND approval.document_id=request.id::text
                AND approval.document_type=$2
            ), '[]'::jsonb) AS approval_history
     FROM erp_financial_control_requests request
     LEFT JOIN erp_customer_invoices invoice
       ON invoice.id=request.invoice_id AND invoice.company_id=request.company_id
     JOIN erp_chart_of_accounts debit
       ON debit.id=request.debit_account_id AND debit.company_id=request.company_id
     JOIN erp_chart_of_accounts credit
       ON credit.id=request.credit_account_id AND credit.company_id=request.company_id
     WHERE request.company_id=$1 AND request.request_type=$3
     ORDER BY request.created_at DESC
     LIMIT 500`,
    [companyId, type.documentType, type.value],
  );
  return result.rows;
}

async function applyApprovalTransition({ client, request, actorId }) {
  const rowResult = await client.query(
    `SELECT * FROM erp_financial_control_requests
     WHERE id=$1 AND company_id=$2
     FOR UPDATE`,
    [request.documentId, request.companyId],
  );
  const row = rowResult.rows[0];
  if (!row || row.status !== "pending_approval") {
    throw new Error("Financial control request is no longer awaiting approval");
  }

  if (request.status === "rejected" || request.status === "returned_for_changes") {
    await client.query(
      `UPDATE erp_financial_control_requests
       SET status=$3, updated_at=NOW()
       WHERE id=$1 AND company_id=$2 AND status='pending_approval'`,
      [row.id, request.companyId, request.status],
    );
    return;
  }
  if (request.status !== "approved") return;

  const debitType = row.request_type === REQUEST_TYPES.badDebtWriteoff.value ? "expense" : "asset";
  await validatePostingAccount(client, {
    companyId: request.companyId,
    accountId: row.debit_account_id,
    accountType: debitType,
  });
  const creditAccount = await validatePostingAccount(client, {
    companyId: request.companyId,
    accountId: row.credit_account_id,
    accountType: "asset",
  });
  if (row.request_type === REQUEST_TYPES.badDebtWriteoff.value) {
    if (creditAccount.account_code !== ACCOUNT_CODES.accountsReceivable) {
      throw new Error("Bad-debt write-off no longer credits the accounts receivable control account");
    }
    const invoiceResult = await client.query(
      `SELECT id, invoice_no, total_amount, amount_paid, credited_amount, written_off_amount, status
       FROM erp_customer_invoices
       WHERE id=$1 AND company_id=$2 AND is_deleted=FALSE
       FOR UPDATE`,
      [row.invoice_id, request.companyId],
    );
    const invoice = invoiceResult.rows[0];
    if (!invoice || !["posted", "partial", "overdue"].includes(invoice.status)) {
      throw new Error("The customer invoice is no longer open for write-off");
    }
    const available = toMinorUnits(invoice.total_amount)
      - toMinorUnits(invoice.amount_paid || 0)
      - toMinorUnits(invoice.credited_amount || 0)
      - toMinorUnits(invoice.written_off_amount || 0);
    if (toMinorUnits(row.amount) > available) {
      throw new Error("The invoice balance changed and no longer covers this write-off");
    }
  } else {
    const debitAccount = await validatePostingAccount(client, {
      companyId: request.companyId,
      accountId: row.debit_account_id,
      accountType: "asset",
    });
    if (!String(debitAccount.account_code).startsWith("11")
      || !String(creditAccount.account_code).startsWith("11")) {
      throw new Error("Petty-cash replenishment accounts must be cash or bank ledger accounts (code 11xx)");
    }
    if (String(row.debit_account_id) === String(row.credit_account_id)) {
      throw new Error("Petty cash replenishment requires different source and fund accounts");
    }
  }

  const journal = await gl.createJournalInTransaction(client, {
    companyId: request.companyId,
    userId: actorId,
    entryDate: new Date().toISOString().slice(0, 10),
    journalType: "general",
    source: "module",
    referenceNo: row.reference_no || String(row.id),
    description: row.description,
    lines: [
      { account_id: row.debit_account_id, debit: Number(row.amount), credit: 0, description: row.description },
      { account_id: row.credit_account_id, debit: 0, credit: Number(row.amount), description: row.description },
    ],
  });
  await gl.postJournalInTransaction(client, { journalId: journal.id, companyId: request.companyId, userId: actorId });

  if (row.request_type === REQUEST_TYPES.badDebtWriteoff.value) {
    await client.query(
      `UPDATE erp_customer_invoices
       SET written_off_amount=written_off_amount+$3,
           status=CASE
             WHEN amount_paid+credited_amount+written_off_amount+$3 >= total_amount THEN 'written_off'
             WHEN amount_paid+credited_amount+written_off_amount+$3 > 0 THEN 'partial'
             ELSE status
           END,
           updated_by=$4, updated_at=NOW()
       WHERE id=$1 AND company_id=$2`,
      [row.invoice_id, request.companyId, row.amount, actorId],
    );
  }
  const updated = await client.query(
    `UPDATE erp_financial_control_requests
     SET status='posted',journal_id=$3,approved_by=$4,approved_at=NOW(),updated_at=NOW()
     WHERE id=$1 AND company_id=$2 AND status='pending_approval'
     RETURNING id`,
    [row.id, request.companyId, journal.id, actorId],
  );
  if (!updated.rowCount) throw new Error("Financial control request changed while posting");
  await logAudit({
    client,
    companyId: request.companyId,
    userId: actorId,
    entityType: "erp_financial_control_requests",
    entityId: row.id,
    action: `${row.request_type}_posted`,
    oldValues: { status: "pending_approval" },
    newValues: { status: "posted", journal_id: journal.id, amount: Number(row.amount) },
  });
}

module.exports = {
  REQUEST_TYPES,
  validateAmount,
  createRequest,
  listRequests,
  applyApprovalTransition,
};
