const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const pool = require("../src/db");

test("P8 fail-closed role and tenant context", async () => {
  await pool.assertRestrictedDatabaseRole();

  const unscoped = await pool.query("SELECT id FROM erp_branches LIMIT 10");
  assert.equal(unscoped.rowCount, 0, "unscoped tenant query must return no rows");

  const company = await pool.query("SELECT id FROM erp_companies WHERE is_deleted = FALSE LIMIT 1");
  assert.equal(company.rowCount, 1);

  await pool.runWithTenantContext(company.rows[0].id, async () => {
    const scoped = await pool.query(
      "SELECT id FROM erp_branches WHERE company_id = $1 LIMIT 10",
      [company.rows[0].id],
    );
    assert.ok(scoped.rowCount >= 1, "tenant-scoped query must see its own branches");
  });

  const another = await pool.query(
    "SELECT id FROM erp_branches WHERE company_id = $1 LIMIT 1",
    [company.rows[0].id],
  );
  assert.equal(another.rowCount, 0, "tenant context must not leak outside run scope");
});

test("P8 cross-company branch isolation", async () => {
  await pool.assertRestrictedDatabaseRole();

  const suffix = crypto.randomUUID();
  let companyBId;
  let branchBId;
  try {
    const companyB = await pool.query(
      "INSERT INTO erp_companies (code,name,is_active,is_deleted) VALUES ($1,$2,true,false) RETURNING id",
      [`P8B-${suffix.slice(0, 8)}`, "P8 Company B"],
    );
    companyBId = companyB.rows[0].id;

    const branchB = await pool.runWithTenantContext(companyBId, () =>
      pool.query(
        "INSERT INTO erp_branches (company_id,code,name,is_active,is_deleted) VALUES ($1,$2,$3,true,false) RETURNING id",
        [companyBId, "P8B-HQ", "P8 Company B HQ"],
      ),
    );
    branchBId = branchB.rows[0].id;

    const companyA = await pool.query(
      "SELECT id FROM erp_companies WHERE is_deleted = FALSE ORDER BY created_at LIMIT 1",
    );
    const companyAId = companyA.rows[0]?.id;
    assert.ok(companyAId);

    const readBAsA = await pool.runWithTenantContext(companyAId, () =>
      pool.query("SELECT id FROM erp_branches WHERE company_id = $1 AND id = $2", [companyBId, branchBId]),
    );
    assert.equal(readBAsA.rowCount, 0, "company A must not read company B");
  } finally {
    if (companyBId) {
      await pool.runWithTenantContext(companyBId, async () => {
        if (branchBId) await pool.query("DELETE FROM erp_branches WHERE id = $1", [branchBId]);
      });
      await pool.query("DELETE FROM erp_companies WHERE id = $1", [companyBId]);
    }
  }
});
