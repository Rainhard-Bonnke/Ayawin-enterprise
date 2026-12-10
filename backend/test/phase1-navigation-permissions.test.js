const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const inventoryRoutePath = path.resolve(__dirname, "../src/routes/v1/inventory.js");
const inventoryRoutes = fs.readFileSync(inventoryRoutePath, "utf8");
const platformRoutes = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/platform.js"), "utf8");
const procurementRoutes = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/procurement.js"), "utf8");
const masterDataRoutes = fs.readFileSync(path.resolve(__dirname, "../src/routes/v1/masterData.js"), "utf8");

test("the known migration 130 checksum drift is explicitly approved and repaired additively", () => {
  const { isApprovedPreviousChecksum } = require("../src/migrate");
  assert.equal(
    isApprovedPreviousChecksum(
      "130_phase1_navigation_permissions.sql",
      "6ea8466c093d21c34499c5c47cffe266be01c2fb1cf523bb084043962d09b6a3",
    ),
    true,
  );
  assert.equal(
    isApprovedPreviousChecksum(
      "130_phase1_navigation_permissions.sql",
      "f".repeat(64),
    ),
    false,
  );

  const repair = fs.readFileSync(
    path.resolve(__dirname, "../migrations/133_phase1_finance_budget_permission.sql"),
    "utf8",
  );
  assert.match(repair, /finance\.budget\.manage/);
  assert.match(repair, /ON CONFLICT \(code\) DO NOTHING/);
  assert.match(repair, /role\.name IN \('Owner', 'Finance Manager'\)/);
  assert.match(repair, /ON CONFLICT \(role_id, permission_id\) DO NOTHING/);
});

test("inventory API routes are authenticated and use inventory.view, not procurement.view", () => {
  assert.match(inventoryRoutes, /router\.use\(authenticateErp\)/);
  assert.doesNotMatch(inventoryRoutes, /requirePermission\("procurement\.view"\)/);
  const reads = (inventoryRoutes.match(/router\.get\([^\n]+/g) || []).filter(
    (route) => !route.includes("/fleet/"),
  );
  assert.ok(reads.length > 0, "expected inventory read routes");
  for (const route of reads) {
    assert.match(route, /requirePermission\("inventory\.view"\)/, route);
  }
});

test("inventory transfer dispatch and receipt use inventory action permissions", () => {
  assert.match(
    inventoryRoutes,
    /router\.post\("\/transfers", requirePermission\("inventory\.adjust"\)/,
  );
  assert.match(
    inventoryRoutes,
    /router\.post\("\/transfers\/:transferId\/receive", requirePermission\("inventory\.approve"\)/,
  );
});

test("material return posting uses an Inventory create permission and preserves prior access", () => {
  assert.match(
    inventoryRoutes,
    /router\.post\("\/material-issues\/:id\/returns", requirePermission\("inventory\.material_return\.create"\)/,
  );
  const migrationFiles = fs.readdirSync(path.resolve(__dirname, "../migrations"));
  const migrationSql = migrationFiles
    .filter((filename) => /^\d+.*\.sql$/.test(filename))
    .map((filename) => fs.readFileSync(path.resolve(__dirname, "../migrations", filename), "utf8"))
    .join("\n");
  assert.match(migrationSql, /inventory\.material_return\.create/);
  assert.match(migrationSql, /previous\.code = 'procurement\.create'/);
});

test("material requisition workflows use Inventory create and approve permissions", () => {
  assert.match(inventoryRoutes, /router\.post\("\/material-requisitions", requirePermission\("inventory\.material_requisition\.create"\)/);
  assert.match(inventoryRoutes, /router\.post\("\/material-requisitions\/:id\/submit", requirePermission\("inventory\.material_requisition\.create"\)/);
  assert.match(inventoryRoutes, /router\.post\("\/material-requisitions\/:id\/review", requirePermission\("inventory\.material_requisition\.approve"\)/);
  assert.match(inventoryRoutes, /router\.post\("\/material-requisitions\/:id\/issues", requirePermission\("inventory\.material_requisition\.create"\)/);
  const migrationFiles = fs.readdirSync(path.resolve(__dirname, "../migrations"));
  const migrationSql = migrationFiles
    .filter((filename) => /^\d+.*\.sql$/.test(filename))
    .map((filename) => fs.readFileSync(path.resolve(__dirname, "../migrations", filename), "utf8"))
    .join("\n");
  assert.match(migrationSql, /inventory\.material_requisition\.create/);
  assert.match(migrationSql, /inventory\.material_requisition\.approve/);
  assert.match(migrationSql, /previous\.code = 'procurement\.create'/);
  assert.match(migrationSql, /previous\.code = 'procurement\.approve'/);
  const reviewerGrant = fs.readFileSync(
    path.resolve(__dirname, "../migrations/136_storekeeper_material_requisition_review.sql"),
    "utf8",
  );
  assert.match(reviewerGrant, /role\.name IN \('Storekeeper', 'Warehouse Manager'\)/);
  assert.match(reviewerGrant, /inventory\.material_requisition\.approve/);
});

test("the inventory permission migration preserves access for former procurement viewers", () => {
  const migrations = fs.readdirSync(path.resolve(__dirname, "../migrations"));
  const sql = migrations
    .filter((filename) => /^\d+.*\.sql$/.test(filename))
    .map((filename) => fs.readFileSync(path.resolve(__dirname, "../migrations", filename), "utf8"))
    .join("\n");
  assert.match(sql, /inventory\.view/);
  assert.match(sql, /inventory_permission\.code = 'inventory\.view'[\s\S]*?procurement_permission\.code = 'procurement\.view'/);
});

test("migration 143 seeds scoped permissions and carries existing navigation forward additively", () => {
  const migration = fs.readFileSync(
    path.resolve(__dirname, "../migrations/143_phase1_submodule_permissions.sql"),
    "utf8",
  );
  assert.ok(migration.includes("module_id || '.' || replace(entry_id, '-', '_')"));
  assert.match(migration, /CROSS JOIN \(VALUES \('view'\), \('create'\), \('edit'\), \('approve'\)\)/);
  assert.match(migration, /previous\.code = ANY\(registry\.legacy_view_codes\)/);
  assert.match(migration, /previous\.code = 'procurement\.view'/);
  assert.match(migration, /NOT registry\.sensitive/);
  assert.match(migration, /ON CONFLICT \(role_id, permission_id\) DO NOTHING/);
  assert.doesNotMatch(migration, /DELETE\s+FROM\s+erp_role_permissions/i);
  assert.match(migration, /'Owner', '\*', NULL, TRUE/);
  assert.match(migration, /'Auditor', '\*', NULL, TRUE/);

  const actionSection = migration.split("-- New template roles receive only the scoped actions explicitly assigned to")[1];
  assert.ok(actionSection, "expected the template action grant section");
  const createGrant = actionSection.split("INSERT INTO erp_role_permissions")[2];
  assert.ok(createGrant, "expected the scoped create grant statement");
  assert.match(createGrant, /'Sales Representative'.*'sales-orders'/);
  assert.match(createGrant, /'Cashier'.*'accounts-receivable'/);
  assert.match(createGrant, /'Storekeeper'.*'purchase-requisitions'/);
  assert.match(createGrant, /'HR Officer'.*'payroll'/);
  assert.doesNotMatch(createGrant, /role\.name = 'Owner'/);
});

test("platform persistence APIs use specific permissions seeded by migration 131", () => {
  const requiredRoutes = [
    [/router\.get\(\s*["']\/documents\/:documentType\/:documentId\/attachments["'][\s\S]{0,180}?requirePermission\(\s*["']documents\.view["']\s*\)/, "documents.view"],
    [/router\.post\(\s*["']\/documents\/:documentType\/:documentId\/attachments["'][\s\S]{0,180}?requirePermission\(\s*["']documents\.create["']\s*\)/, "documents.create"],
    [/router\.get\(\s*["']\/documents\/:documentType\/:documentId\/attachments\/:attachmentId["'][\s\S]{0,180}?requirePermission\(\s*["']documents\.view["']\s*\)/, "documents.view"],
    [/router\.get\(\s*["']\/org-hierarchy["'][\s\S]{0,180}?requirePermission\(\s*["']org\.view["']\s*\)/, "org.view"],
    [/router\.post\(\s*["']\/org-hierarchy["'][\s\S]{0,180}?requirePermission\(\s*["']org\.manage["']\s*\)/, "org.manage"],
    [/router\.get\(\s*["']\/branch-dimensions["'][\s\S]{0,180}?requirePermission\(\s*["']finance\.view["']\s*\)/, "finance.view"],
    [/router\.post\(\s*["']\/branch-dimensions["'][\s\S]{0,180}?requirePermission\(\s*["']finance\.branch\.manage["']\s*\)/, "finance.branch.manage"],
    [/router\.get\(\s*["']\/reminders["'][\s\S]{0,180}?requirePermission\(\s*["']notifications\.view["']\s*\)/, "notifications.view"],
    [/router\.post\(\s*["']\/reminders["'][\s\S]{0,180}?requirePermission\(\s*["']notifications\.create["']\s*\)/, "notifications.create"],
    [/router\.get\(\s*["']\/reminders\/due["'][\s\S]{0,180}?requirePermission\(\s*["']notifications\.view["']\s*\)/, "notifications.view"],
  ];
  assert.match(platformRoutes, /router\.use\(authenticateErp\)/);
  for (const [routePattern, permission] of requiredRoutes) {
    assert.match(platformRoutes, routePattern, `expected a route protected by ${permission}`);
  }

  const migration = fs.readFileSync(path.resolve(__dirname, "../migrations/131_phase1_platform_persistence.sql"), "utf8");
  for (const permission of ["documents.view", "documents.create", "org.view", "org.manage", "finance.branch.manage", "notifications.view", "notifications.create"]) {
    assert.match(migration, new RegExp(`'${permission}'`));
  }
});

test("Accounts Payable API uses finance-scoped permissions and migration 132 preserves existing grants", () => {
  const expectedRoutes = [
    [/router\.get\("\/supplier-bills"[\s\S]{0,100}?requirePermission\("finance\.ap\.view"\)/, "finance.ap.view"],
    [/router\.get\("\/supplier-bills\/:id"[\s\S]{0,100}?requirePermission\("finance\.ap\.view"\)/, "finance.ap.view"],
    [/router\.post\("\/supplier-bills"[\s\S]{0,100}?requirePermission\("finance\.ap\.create"\)/, "finance.ap.create"],
    [/"\/supplier-bills\/:id\/post"[\s\S]{0,100}?requirePermission\("finance\.ap\.approve"\)/, "finance.ap.approve"],
    [/router\.get\("\/supplier-payments"[\s\S]{0,100}?requirePermission\("finance\.ap\.view"\)/, "finance.ap.view"],
    [/router\.post\("\/supplier-payments"[\s\S]{0,100}?requirePermission\("finance\.ap\.create"\)/, "finance.ap.create"],
    [/"\/supplier-payments\/:id\/post"[\s\S]{0,100}?requirePermission\("finance\.ap\.approve"\)/, "finance.ap.approve"],
  ];
  for (const [pattern, permission] of expectedRoutes) {
    const match = procurementRoutes.match(pattern);
    assert.ok(match, `expected route matching ${pattern}`);
    assert.match(match[0], new RegExp(`requirePermission\\("${permission}"\\)`));
  }

  const migration = fs.readFileSync(path.resolve(__dirname, "../migrations/132_accounts_payable_permissions.sql"), "utf8");
  for (const permission of ["finance.ap.view", "finance.ap.create", "finance.ap.approve"]) {
    assert.match(migration, new RegExp(`'${permission}'`));
  }
  assert.match(migration, /ap_view\.code = 'finance\.ap\.view'[\s\S]*?previous\.code IN \('procurement\.view', 'finance\.view'\)/);
  assert.match(migration, /ap_create\.code = 'finance\.ap\.create'[\s\S]*?previous\.code = 'procurement\.create'/);
  assert.match(migration, /ap_approve\.code = 'finance\.ap\.approve'[\s\S]*?previous\.code = 'procurement\.approve'/);
  assert.match(procurementRoutes, /router\.get\("\/goods-receipts", requireAnyPermission\("procurement\.view", "finance\.ap\.view"\)/);
});

test("procurement users can read tenant payment terms to bind supplier records by id", () => {
  const route = masterDataRoutes.match(/router\.use\(\s*"\/payment-terms",[\s\S]*?\n\s*\}\),\s*\n\);/);
  assert.ok(route, "expected the master payment terms route");
  assert.match(route[0], /viewPermissions:\s*\[[^\]]*"procurement\.view"/);
  assert.match(masterDataRoutes, /router\.use\(authenticateErp\)/);
});
