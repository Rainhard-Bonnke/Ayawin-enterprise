const fs = require("node:fs");
const path = require("node:path");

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
    "RHF/Zod forms cover login, customer create/edit, CRM lead/activity/opportunity/quote/order conversion, expense claims/reimbursements, fixed asset registration/disposal/depreciation, cash/bank account setup, bank statement reconciliation, Accounts Payable bill/payment, Tax Management categories/remittance, Supplier Credit Notes, Sales orders and targets, commission plans, five HR controls (claims, profile changes, leave rules, future changes, retention), Master Data parties and warehouses, VAT rate versions, Procurement supplier details, and Users invitation, role, IP allowlist, and MFA forms. Users validate contact fields, IPv4/IPv6 CIDR, role names, and six-digit MFA codes. Procurement supplier, purchase-order, goods-receipt, and receive-dialog component tests cover saved terms, filters, action delegation, line edits, and loading/empty states. Shared generic schemas validate dates, money, quantities, and form-specific fields without introducing statutory values. Frontend suite: 267/267.",
  ],
  [
    "A4",
    "Frontend structure and permissions",
    "In progress",
    "A registry now drives module navigation, route access, dashboard cards, breadcrumbs, and command search; sidebar module and submodule dropdowns are styled as a nested navigation tree with active-route highlights, accessible toggles, and a deep-link test for ancestor expansion. Multi-currency and canonical cross-links are covered by tests. The Users page delegates search, role/sort filters, table rendering, loading/error/empty states, confirmation-gated deactivation, pagination, and the active-session panel (including retryable error/loading/empty states and revoke delegation) to tested components; its page is 943 lines. CRM lead register search, stage, convert, and archive actions are delegated through a tested component with permission and loading/error/empty coverage; the page is 786 lines. Accounts Payable uses finance.ap.view/create/approve with additive migration carry-forward, three AP browser journeys, and a permission-aware payment register component; its page is 612 lines. Its payment and supplier bill forms plus its extracted payment register, and the HR employee, attendance, leave, payroll, recruitment, lifecycle and employee account-linking dialog are extracted into feature components; lifecycle, onboarding and payroll query state/actions now use dedicated hooks; inventory stock normalization, summary KPI cards, findings queue, reorder/expiry panels, stock table, filters, and transfer dialog now live in feature files, reducing its page to 387 lines; Route Closures register and review table are extracted into a tested component, reducing its page to 278 lines. The Invoices register search, sort, table, row selection, and pagination are now a tested feature component; invoice create and detail dialogs are tested for line/tax state, verification, and permission-gated invoice actions; its page is 502 lines. An invoice detail browser journey verifies the submitted hash. Sales Orders filters, table, workflow action controls, export, and pagination are a tested feature component; Sales Credit & Pipeline analytics are a tested panel with loading/error/empty states; its page is 788 lines. Supplier Credit Notes maker-checker register actions are now a tested component and its parent page is 706 lines. Accounting reporting, VAT, aging, journal, cash flow, fiscal-period/year, summary, and export components are extracted and covered; its route is 385 lines. Cash & Bank cash book filters and journal display are extracted with tests; its route is 381 lines. Fixed Assets register, summary, and depreciation dialog are extracted with tests; its route is 384 lines. Settings warehouse and notification template panels are extracted and its static tax rates now link to Tax Management; its route is 396 lines. Financial Reporting readiness queries the selected-period close checklist and VAT return; component/browser coverage confirms locked working papers are not labeled filed. Invoice create/detail and Sales create/pick/detail workflows still need extraction. Master Data CSV/import, VAT history, product items, customer/supplier forms, and warehouse forms are extracted into feature files; Procurement supplier editing, directory, health summary, purchase-order workspace, goods-receipt history, and receive-lines dialog are extracted into components; its parent page is 550 lines; HR is 400 lines. 22 feature pages remain over 400 lines; Material Returns, Material Requisitions, and POS checkout panel components are extracted and tested; Material Returns registers and empty states are now handled by a tested component; role-wide browser/axe coverage and other Phase 1 work remain.",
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
    "Frontend unit tests pass (267/267); lint and TypeScript pass. Focused Users and Accounts Payable Playwright journeys pass (1/1 and 3/3) against the dev server. Sidebar interaction tests cover styled module and submodule dropdowns and open ancestor groups for a deep-linked Driver Stock route. Production build passes when run with the required filesystem access; the production Nitro Finance/Fixed Assets journey passes (1/1), and the production Settings warehouse and Tax Management cross-link journey passes (1/1). Full role-wide Playwright/axe remains unverified. Latest backend unit run: 179/179 passed. Latest backend e2e run: 58/65 passed, 6 failed, 1 skipped (fresh CI database precondition). Failures: expense-claim route returns 404, GL rebuild comparison, reorder supplier link, two payroll flows with no open fiscal period, and Sales Manager role segregation. CI, staging, and role-wide route/axe coverage remain.",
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
].join("\n");

if (process.argv.includes("--check")) {
  if (!fs.existsSync(outputPath) || fs.readFileSync(outputPath, "utf8") !== content) {
    console.error("docs/MODULE-MATRIX.md is stale. Run node scripts/generate-module-matrix.cjs.");
    process.exitCode = 1;
  }
} else {
  fs.writeFileSync(outputPath, content);
}
