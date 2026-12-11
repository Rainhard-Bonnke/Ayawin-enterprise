const test = require("node:test");
const assert = require("node:assert/strict");
const { applyApprovalTransition } = require("../src/services/expenseClaimService");

test("rejected expense claim approval records the engine decision", async () => {
  const updates = [];
  const client = {
    async query(sql, values) {
      if (sql.includes("FROM erp_expense_claims")) {
        return {
          rows: [{
            id: "claim-1",
            company_id: "company-1",
            status: "submitted",
          }],
          rowCount: 1,
        };
      }
      if (sql.includes("UPDATE erp_expense_claims")) {
        updates.push({ sql, values });
        return { rows: [], rowCount: 1 };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };

  await applyApprovalTransition({
    client,
    actorId: "reviewer",
    request: {
      documentId: "claim-1",
      companyId: "company-1",
      status: "rejected",
      actions: [{ comment: "Receipt is incomplete" }],
    },
  });

  assert.equal(updates.length, 1);
  assert.match(updates[0].sql, /status='rejected'/);
  assert.equal(updates[0].values[2], "Receipt is incomplete");
  assert.equal(updates[0].values[3], "reviewer");
});
