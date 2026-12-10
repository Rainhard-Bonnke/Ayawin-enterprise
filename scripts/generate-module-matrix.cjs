const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function getProperty(node, name) {
  return node.properties.find((property) => property.name?.text === name);
}

function stringArray(node) {
  return node && ts.isArrayLiteralExpression(node)
    ? node.elements.filter(ts.isStringLiteral).map((element) => element.text)
    : [];
}

function readRegistryEvidence() {
  const registryPath = path.resolve(__dirname, "../src/config/modules.ts");
  const source = ts.createSourceFile(
    registryPath,
    fs.readFileSync(registryPath, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const declarations = new Map(
    source.statements
      .filter(ts.isVariableStatement)
      .flatMap((statement) =>
        statement.declarationList.declarations.map((declaration) => [
          declaration.name.text,
          declaration.initializer,
        ]),
      ),
  );
  const registry = declarations.get("registryModules");
  const documents = declarations.get("documentTypesByEntry");
  if (!registry || !documents) throw new Error("Could not read the module registry definitions.");

  const documentTypesByEntry = new Map(
    documents.properties.map((property) => [
      property.name.text.replace(/^["']|["']$/g, ""),
      stringArray(property.initializer),
    ]),
  );
  const evidence = [];
  for (const module of registry.elements) {
    const moduleId = getProperty(module, "id").initializer.text;
    const moduleTitle = getProperty(module, "title").initializer.text;
    const entriesName = getProperty(module, "entries").initializer.text;
    const entries = declarations.get(entriesName);
    if (!entries) throw new Error(`Could not read registry entries for ${moduleId}.`);
    for (const call of entries.elements) {
      const [id, title, route] = call.arguments;
      const entryId = id.text;
      const viewCode = `${moduleId}.${entryId.replace(/-/g, "_")}.view`;
      evidence.push({
        moduleTitle,
        title: title.text,
        route: route.text,
        viewCode,
        documentTypes: documentTypesByEntry.get(entryId) ?? [],
      });
    }
  }
  return evidence;
}

const registryEvidence = readRegistryEvidence();

const rows = [
  [
    "A1",
    "Legacy API removal",
    "Complete",
    "Legacy API and demo markers are guarded by a source scan.",
  ],
  [
    "A2",
    "TanStack Query data layer",
    "In progress",
    "Shared list/document/action hooks and URL-backed filters exist; no direct network call remains inside a route or feature useEffect, guarded by scripts/no-effect-network-fetch.test.cjs. Master Data VAT versions, Procurement supplier create/update/delete, Accounts Payable supplier tax residency, dashboard eTIMS retry, HR employee account linking, My Work leave/encashment/claim/profile-change actions, payroll run creation/approval/lock/post/release, Users invitation, role creation, role permission, user deactivation, MFA, IP allowlist create/delete, session revoke, Settings eTIMS/M-Pesa/notification actions, Driver & Warehouse Stock vehicle/transfer/stocktake actions, Delivery proof attachment uploads, and Expense receipt uploads now use mutation hooks. Successful actions invalidate affected user, role, security, payable, HR/self-service/payroll, settings, dashboard, driver workspace, transfer, delivery register, or expense summary queries. Payroll, Settings, driver-stock, Delivery attachment, Expense receipt, and My Work mutations pass unit coverage. Accounts Payable residency, dashboard retry, HR account linking, and Users administration/security mutations pass unit coverage; Users security actions pass a Playwright journey. Shared hook tests now cover deferred document queries and prove failed mutations leave cached lists unchanged. Other action handlers still need migration.",
  ],
  [
    "A3",
    "Forms and validation",
    "In progress",
    "RHF/Zod forms cover login, customer create/edit, CRM lead/activity/opportunity/quote/order conversion, expense claims/reimbursements, fixed asset registration/disposal/depreciation, cash/bank account setup, bank statement reconciliation, Accounts Payable bill/payment, Tax Management categories/remittance, Supplier Credit Notes, Sales orders and targets, commission plans, five HR controls (claims, profile changes, leave rules, future changes, retention), Master Data parties and warehouses, VAT rate versions, Procurement supplier details, and Users invitation, role, IP allowlist, and MFA forms. Users validate contact fields, IPv4/IPv6 CIDR, role names, and six-digit MFA codes. Procurement supplier, purchase-order, goods-receipt, and receive-dialog component tests cover saved terms, filters, action delegation, line edits, and loading/empty states. Shared generic schemas validate dates, money, quantities, and form-specific fields without introducing statutory values. Frontend suite: 278/278.",
  ],
  [
    "A4",
    "Frontend structure and permissions",
    "In progress",
    "Registry-driven routes and per-entry view/create/edit/approve codes are present; migration 143 adds scoped grants and sensitive-workspace exclusions. Inventory routes are authenticated and no longer require procurement.view. Migration 130 also granted broad legacy actions to seeded templates, and migration 143 does not revoke them; multiple API routes and UI controls still consume those codes, so scoped action least-privilege is not enforced and task 1.4 remains incomplete. The exact Attachment 1 tree was not provided, so the repository tree is not claimed to match it. Feature extraction remains in progress.",
  ],
  [
    "A5",
    "Session security",
    "Complete",
    "Refresh token is cookie-backed, access token is in memory, CSRF checks are enabled, and stale refresh cannot overwrite login.",
  ],
  [
    "A6",
    "Deployment foundation",
    "In progress",
    "Render, environment and CI foundations are updated; Render validation and staging deployment remain unverified.",
  ],
  [
    "A7",
    "Tests and CI",
    "In progress",
    "The sidebar timeout was traced to Vitest launching 94 workers and fixed with a four-worker cap, not a larger timeout. Role journeys use bounded batches without fixed waits. After registry-scoped permission fixture updates, the complete Playwright suite passed twice consecutively (135/135 each run); the full frontend suite passed (94 files, 278 tests). Scoped frontend tests and Phase 1 backend permission tests passed. Typecheck, production build, and scoped lint passed. Backend e2e was not run; migration 143 has not been applied to a live database.",
  ],
];

const outputPath = path.resolve(__dirname, "../docs/MODULE-MATRIX.md");
const content = [
  "# Phase A module matrix",
  "",
  "Generated from the Phase A scope in the implementation pack. Update the task rows in `scripts/generate-module-matrix.cjs`, then regenerate this file after each Phase A task change.",
  "",
  "| Task | Module | Status | Current evidence / remaining work |",
  "|---|---|---|---|",
  ...rows.map(
    ([task, module, status, details]) => `| ${task} | ${module} | ${status} | ${details} |`,
  ),
  "",
  "## Registered sub-module evidence",
  "",
  "This table documents the current registry only. It is not proof that the missing Attachment 1 tree matches the implementation.",
  "",
  "| Module | Sub-module | Route | View permission | Document types | Evidence |",
  "|---|---|---|---|---|---|",
  ...registryEvidence.map(
    ({ moduleTitle, title, route, viewCode, documentTypes }) =>
      `| ${moduleTitle} | ${title} | \`${route}\` | \`${viewCode}\` | ${documentTypes.join(", ") || "none"} | \`src/config/modules.test.ts\`; \`e2e/module-authorization-journey.spec.ts\` |`,
  ),
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (!fs.existsSync(outputPath) || fs.readFileSync(outputPath, "utf8") !== content) {
    console.error("docs/MODULE-MATRIX.md is stale. Run node scripts/generate-module-matrix.cjs.");
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(outputPath, content);
}
