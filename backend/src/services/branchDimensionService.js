const pool = require("../db");

async function createBranchDimension({ companyId, branchId, branchName, currency = "KES", allowedAccounts = [] }, db = pool) {
  if (!companyId || !branchId || !branchName) {
    throw new Error("companyId, branchId, and branchName are required");
  }
  const result = await db.query(
    `INSERT INTO erp_branch_dimensions(company_id, branch_id, branch_name, currency, allowed_accounts)
     VALUES ($1,$2,$3,$4,$5::jsonb)
     ON CONFLICT (company_id, branch_id) DO UPDATE SET branch_name=EXCLUDED.branch_name, currency=EXCLUDED.currency, allowed_accounts=EXCLUDED.allowed_accounts
     RETURNING *`,
    [companyId, branchId, String(branchName).trim(), String(currency).toUpperCase(), JSON.stringify(Array.isArray(allowedAccounts) ? allowedAccounts.map(String) : [])],
  );
  return mapBranchDimension(result.rows[0]);
}

function mapBranchDimension(row) {
  return { id: `${row.company_id}:${row.branch_id}`, companyId: row.company_id, branchId: row.branch_id,
    branchName: row.branch_name, currency: row.currency, allowedAccounts: row.allowed_accounts, createdAt: row.created_at };
}

async function listBranchDimensions(companyId, db = pool) {
  if (!companyId) throw new Error("companyId is required to list branch dimensions");
  const result = await db.query("SELECT * FROM erp_branch_dimensions WHERE company_id=$1 ORDER BY branch_name", [companyId]);
  return result.rows.map(mapBranchDimension);
}

function summarizeBranchBalances(entries = []) {
  const totals = new Map();
  for (const entry of entries) {
    const key = `${entry.branchId}:${entry.accountCode}`;
    const current = totals.get(key) || { branchId: entry.branchId, accountCode: entry.accountCode, debit: 0, credit: 0 };
    current.debit += Number(entry.debit || 0);
    current.credit += Number(entry.credit || 0);
    totals.set(key, current);
  }

  return Array.from(totals.values()).map((entry) => ({
    ...entry,
    net: Number(entry.debit) - Number(entry.credit),
  }));
}

function consolidateBranchBalances(entries = []) {
  const byBranch = new Map();
  for (const entry of entries) {
    const branch = byBranch.get(entry.branchId) || { branchId: entry.branchId, debit: 0, credit: 0 };
    branch.debit += Number(entry.debit || 0);
    branch.credit += Number(entry.credit || 0);
    byBranch.set(entry.branchId, branch);
  }

  const branches = Array.from(byBranch.values()).map((entry) => ({
    ...entry,
    net: Number(entry.debit) - Number(entry.credit),
  }));

  return {
    branches,
    consolidated: branches.reduce((sum, branch) => sum + Number(branch.net || 0), 0),
  };
}

function createBranchJournalEntry({ companyId, branchId, accountCode, debit = 0, credit = 0 }) {
  if (!companyId || !branchId || !accountCode) {
    throw new Error("companyId, branchId, and accountCode are required");
  }
  const entry = {
    companyId: String(companyId),
    branchId: String(branchId),
    accountCode: String(accountCode),
    debit: Number(debit || 0),
    credit: Number(credit || 0),
  };

  if (entry.debit < 0 || entry.credit < 0) {
    throw new Error("Branch journal entries cannot be negative");
  }
  return entry;
}

module.exports = {
  createBranchDimension,
  listBranchDimensions,
  summarizeBranchBalances,
  consolidateBranchBalances,
  createBranchJournalEntry,
};
