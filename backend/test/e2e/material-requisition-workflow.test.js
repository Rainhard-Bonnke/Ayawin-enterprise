const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { getTestContext, pool } = require("./helpers");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
}
if (!process.env.MFA_ENCRYPTION_KEY || process.env.MFA_ENCRYPTION_KEY.length < 32) {
  process.env.MFA_ENCRYPTION_KEY = crypto.randomBytes(48).toString("hex");
}

const userService = require("../../src/services/userService");
const tokenService = require("../../src/services/tokenService");
const { app } = require("../../src/index");

async function createActor(context, suffix, roleName) {
  const actor = await pool.query(
    `INSERT INTO erp_users (
       company_id, default_branch_id, role_id, username, email, full_name,
       status, created_by
     )
     SELECT source.company_id, source.default_branch_id, role.id, $3, $4, $5, 'active', source.id
     FROM erp_users source
     JOIN erp_roles role ON role.company_id = source.company_id AND role.name = $2 AND role.is_deleted = FALSE
     WHERE source.id = $1
     RETURNING id`,
    [context.userId, roleName, `e2e-mr-${suffix}`, `e2e-mr-${suffix}@example.test`, `E2E MR ${suffix}`],
  );
  assert.equal(actor.rowCount, 1, `expected seeded ${roleName} role`);
  return userService.findUserById(actor.rows[0].id);
}

test("material requisitions enforce authenticated create, maker-checker submit, and reviewer approval", async () => {
  const context = await getTestContext();
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const [makerUser, reviewerUser, unauthorizedUser] = await Promise.all([
    createActor(context, `${suffix}-maker`, "System Administrator"),
    createActor(context, `${suffix}-reviewer`, "Storekeeper"),
    createActor(context, `${suffix}-unauthorized`, "Employee"),
  ]);
  const [makerToken, reviewerToken, unauthorizedToken] = [makerUser, reviewerUser, unauthorizedUser]
    .map((user) => tokenService.generateAccessToken(user));

  const item = await pool.query(
    `SELECT id FROM erp_items
     WHERE company_id = $1 AND is_stock_item = TRUE AND is_active = TRUE AND is_deleted = FALSE
     ORDER BY item_code LIMIT 1`,
    [context.companyId],
  );
  assert.ok(item.rowCount, "test data needs an active stocked item");
  const warehouse = await pool.query(
    `SELECT id FROM erp_warehouses
     WHERE company_id = $1 AND is_active = TRUE AND is_deleted = FALSE
     ORDER BY code LIMIT 1`,
    [context.companyId],
  );
  assert.ok(warehouse.rowCount, "test data needs an active warehouse");

  const server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/inventory/material-requisitions`;
  const request = (path, token, { method = "GET", body } = {}) => fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  try {
    const unauthenticated = await request("", null, {
      method: "POST",
      body: { warehouse_id: warehouse.rows[0].id, purpose: "Unauthenticated", lines: [] },
    });
    assert.equal(unauthenticated.status, 401);

    const forbidden = await request("", unauthorizedToken, {
      method: "POST",
      body: { warehouse_id: warehouse.rows[0].id, purpose: "No permission", lines: [] },
    });
    assert.equal(forbidden.status, 403);

    const invalid = await request("", makerToken, {
      method: "POST",
      body: {
        warehouse_id: warehouse.rows[0].id,
        department: "Events",
        purpose: "Invalid quantity rejection",
        lines: [{ item_id: item.rows[0].id, quantity: 0 }],
      },
    });
    assert.equal(invalid.status, 400);

    const created = await request("", makerToken, {
      method: "POST",
      body: {
        warehouse_id: warehouse.rows[0].id,
        department: "Events",
        purpose: "Internal event stock",
        lines: [{ item_id: item.rows[0].id, quantity: 1 }],
      },
    });
    assert.equal(created.status, 201);
    const requisition = await created.json();
    assert.equal(requisition.status, "draft");

    const submitted = await request(`/${requisition.id}/submit`, makerToken, { method: "POST" });
    assert.equal(submitted.status, 200);
    assert.equal((await submitted.json()).status, "submitted");

    const selfApproval = await request(`/${requisition.id}/review`, makerToken, {
      method: "POST",
      body: { decision: "approve", note: "Maker cannot self-approve" },
    });
    assert.equal(selfApproval.status, 400);
    assert.match((await selfApproval.json()).error, /requester cannot approve/i);

    const approved = await request(`/${requisition.id}/review`, reviewerToken, {
      method: "POST",
      body: { decision: "approve", note: "Independent review" },
    });
    assert.equal(approved.status, 200);
    assert.equal((await approved.json()).status, "approved");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
