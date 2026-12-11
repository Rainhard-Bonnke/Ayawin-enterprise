const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { validateOpeningBalanceRows } = require("../src/services/openingBalanceImportService");
const gl = require("../src/services/glPostingService");

test("P1 opening balance import rejects unbalanced journals", () => {
  assert.throws(
    () => validateOpeningBalanceRows([
      { account_code: "1000", debit: 120, credit: 0 },
      { account_code: "3000", debit: 0, credit: 100 },
    ]),
    /Opening balance must balance/,
  );
});

test("P1 opening balance import accepts a balanced branch journal", () => {
  const result = validateOpeningBalanceRows([
    { account_code: "1000", branch_id: "branch-1", debit: 120.25, credit: 0 },
    { account_code: "3000", branch_id: "branch-1", debit: 0, credit: 120.25 },
  ]);
  assert.equal(result.balanced, true);
  assert.equal(result.entries[0].branchId, "branch-1");
});

test("P1 dimension rebuild function is wired to the journal posting path", () => {
  assert.equal(typeof gl.rebuildDimensionGlBalances, "function");
  const source = fs.readFileSync(path.resolve(__dirname, "../src/services/glPostingService.js"), "utf8");
  assert.match(source, /rebuildDimensionGlBalances\(client,\s*companyId\)/);
  assert.match(source, /erp_dimension_gl_balances/);
});
