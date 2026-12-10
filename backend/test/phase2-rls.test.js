const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const migration138 = fs.readFileSync(path.resolve(__dirname, "../migrations/138_phase2_row_level_security.sql"), "utf8");

test("Phase 2 RLS migration enables policies on core tenant tables", () => {
  for (const table of [
    "erp_approval_requests",
    "erp_approval_actions",
    "erp_approval_delegations",
    "erp_document_attachments",
    "erp_org_departments",
    "erp_org_positions",
    "erp_org_grades",
    "erp_cost_centres",
    "erp_documents",
    "erp_notifications",
    "erp_import_jobs",
  ]) {
    assert.match(migration138, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`));
  }
  assert.match(migration138, /app\.company_id/);
  assert.match(migration138, /WITH CHECK/);
});

test("row-level security service no longer maps business records without tenant scope", () => {
  const rls = require("../src/services/rowLevelSecurityService");
  assert.equal(rls.canAccessRecord({ companyId: "company-a" }, { companyId: "company-b" }), false);
  assert.equal(rls.canAccessRecord({ companyId: "company-a" }, { companyId: "company-a" }), true);
  assert.deepEqual(rls.applyRlsScope([{ companyId: "company-a" }, { companyId: "company-b" }], { companyId: "company-a" }).map((row) => row.companyId), ["company-a"]);
});
