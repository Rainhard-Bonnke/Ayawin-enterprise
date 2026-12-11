const test = require("node:test");
const assert = require("node:assert/strict");
const gl = require("../src/services/glPostingService");
const financialControls = require("../src/services/financialControlRequestService");

function createClient({ requestType = "bad_debt_writeoff", status = "approved" } = {}) {
  const statements = [];
  return {
    statements,
    async query(sql, values = []) {
      statements.push({ sql, values });
      if (sql.includes("FROM erp_financial_control_requests") && sql.includes("FOR UPDATE")) {
        return {
          rowCount: 1,
          rows: [{
            id: "request-1",
            request_type: requestType,
            status: "pending_approval",
            invoice_id: requestType === "bad_debt_writeoff" ? "invoice-1" : null,
            debit_account_id: requestType === "bad_debt_writeoff" ? "expense-1" : "petty-cash-1",
            credit_account_id: requestType === "bad_debt_writeoff" ? "ar-1" : "bank-1",
            amount: 25,
            description: "Controlled financial adjustment",
            reference_no: "CTRL-1",
          }],
        };
      }
      if (sql.includes("FROM erp_chart_of_accounts")) {
        const accountId = values[0];
        return {
          rowCount: 1,
          rows: [{
            id: accountId,
            account_code: ({
              "ar-1": "1200",
              "petty-cash-1": "1110",
              "bank-1": "1100",
            })[accountId] || accountId,
            account_name: "Test account",
          }],
        };
      }
      if (sql.includes("FROM erp_customer_invoices")) {
        return {
          rowCount: 1,
          rows: [{
            id: "invoice-1",
            invoice_no: "INV-1",
            total_amount: 100,
            amount_paid: 25,
            credited_amount: 0,
            written_off_amount: 0,
            status: "partial",
          }],
        };
      }
      if (sql.includes("UPDATE erp_financial_control_requests")) return { rowCount: 1, rows: [] };
      if (sql.includes("UPDATE erp_customer_invoices")) return { rowCount: 1, rows: [] };
      return { rowCount: 1, rows: [] };
    },
  };
}

test("approved bad-debt write-off posts a journal and reduces the invoice balance", async (t) => {
  const client = createClient();
  const originalCreate = gl.createJournalInTransaction;
  const originalPost = gl.postJournalInTransaction;
  const journalOptions = [];
  const posted = [];
  gl.createJournalInTransaction = async (_client, options) => {
    journalOptions.push(options);
    return { id: "journal-1" };
  };
  gl.postJournalInTransaction = async (_client, options) => posted.push(options);
  t.after(() => {
    gl.createJournalInTransaction = originalCreate;
    gl.postJournalInTransaction = originalPost;
  });

  await financialControls.applyApprovalTransition({
    client,
    request: { documentId: "request-1", companyId: "company-1", status: "approved" },
    actorId: "approver-1",
  });

  assert.equal(journalOptions.length, 1);
  assert.deepEqual(journalOptions[0].lines.map((line) => [line.account_id, line.debit, line.credit]), [
    ["expense-1", 25, 0],
    ["ar-1", 0, 25],
  ]);
  assert.deepEqual(posted, [{ journalId: "journal-1", companyId: "company-1", userId: "approver-1" }]);
  assert.ok(client.statements.some(({ sql }) => sql.includes("written_off_amount=written_off_amount+$3")));
  assert.ok(client.statements.some(({ sql }) => sql.includes("SET status='posted',journal_id=$3")));
});

test("rejected financial control requests do not create or post journals", async (t) => {
  const client = createClient({ status: "rejected" });
  const originalCreate = gl.createJournalInTransaction;
  const originalPost = gl.postJournalInTransaction;
  gl.createJournalInTransaction = async () => {
    throw new Error("Rejected requests must not create journals");
  };
  gl.postJournalInTransaction = async () => {
    throw new Error("Rejected requests must not post journals");
  };
  t.after(() => {
    gl.createJournalInTransaction = originalCreate;
    gl.postJournalInTransaction = originalPost;
  });

  await financialControls.applyApprovalTransition({
    client,
    request: { documentId: "request-1", companyId: "company-1", status: "rejected" },
    actorId: "approver-1",
  });

  assert.ok(client.statements.some(({ sql, values }) =>
    sql.includes("UPDATE erp_financial_control_requests") && values[2] === "rejected"));
  assert.equal(client.statements.some(({ sql }) => sql.includes("erp_journals")), false);
});

test("approved petty-cash replenishment transfers between selected asset accounts", async (t) => {
  const client = createClient({ requestType: "petty_cash_replenishment" });
  const originalCreate = gl.createJournalInTransaction;
  const originalPost = gl.postJournalInTransaction;
  const journalOptions = [];
  gl.createJournalInTransaction = async (_client, options) => {
    journalOptions.push(options);
    return { id: "journal-2" };
  };
  gl.postJournalInTransaction = async () => {};
  t.after(() => {
    gl.createJournalInTransaction = originalCreate;
    gl.postJournalInTransaction = originalPost;
  });

  await financialControls.applyApprovalTransition({
    client,
    request: { documentId: "request-1", companyId: "company-1", status: "approved" },
    actorId: "approver-1",
  });

  assert.deepEqual(journalOptions[0].lines.map((line) => [line.account_id, line.debit, line.credit]), [
    ["petty-cash-1", 25, 0],
    ["bank-1", 0, 25],
  ]);
  assert.equal(client.statements.some(({ sql }) => sql.includes("UPDATE erp_customer_invoices")), false);
});

test("financial control amounts are rounded to cents and reject invalid values", () => {
  assert.equal(financialControls.validateAmount(12.345), 12.35);
  assert.throws(() => financialControls.validateAmount(0), /greater than zero/);
  assert.throws(() => financialControls.validateAmount(Number.NaN), /greater than zero/);
});
