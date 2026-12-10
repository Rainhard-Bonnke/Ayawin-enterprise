# Changelog

- P0 scope alignment: added the authoritative scope contract and per-sub-module status evidence; aligned registry navigation, permission-code seeding, and legacy route redirects to that tree. Added a CI scope/status/document-catalogue check. The document PDF endpoint now returns `501 Not Implemented` instead of persisting synthetic empty PDFs, and the renderer rejects missing company or document data. These changes do not mean any sub-module is complete; see `docs/STATUS.md`.

- Phase 2.1 approval-engine work in progress: workflows load from PostgreSQL; request actions enforce maker-checker and duplicate protection under row locks; parallel approvals, timed delegation, per-step escalation, position-based eligibility, and the Approvals Inbox are available. Sales discount and credit-override approvals use the engine and are integration-tested. Other approval flows, document posting gates, and document timelines remain outstanding.

- Added a production Playwright journey for Settings that verifies warehouse search, URL-backed tabs, browser Back restoration, and the Tax Management cross-link; saved browser evidence at `docs/evidence/settings-tax-management-link.png`.

- Extracted Settings warehouse and notification-template panels into tested components and replaced the unsupported static tax-rate table with a link to Tax Management; the Settings route is now 396 lines.

- Extracted the Fixed Assets register, summary cards, and depreciation run dialog into tested components and shared straight-line depreciation calculation; the route is now 384 lines.

- Extracted the Cash & Bank cash book filters, posted-ledger table, running balances, and query states into a tested component; the route is now 381 lines.

- Extracted Accounting report panels, fiscal period/year controls, summary cards, and export actions into typed components with focused tests; reduced the Accounting route to 385 lines.

- Extracted the Accounting period close checklist into a tested component covering loading, blocked checks, and ready state while retaining page-owned close actions; the page is now 628 lines.

- Extracted the Accounting cash flow forecast card into a tested component for period value summaries and unavailable-data guidance.

- Extracted the POS cart and payment panel into a tested component for customer/payment selection, quantities, totals, empty state, and permission-gated checkout; the POS page is now 376 lines.

- Extracted Material Requisitions metrics, list, workflow actions, and loading/empty states into a tested register component, reducing its page from 477 to 342 lines. Replaced Procurement workflow permissions with carried-forward Inventory create and approve permissions in migration 135, then granted Storekeeper review access additively in migration 136. Added API maker-checker rejection/approval coverage and a Storekeeper create-submit browser journey.

- Extracted Material Returns metrics and issue/return registers into a tested feature component; the page is reduced from 421 to 289 lines, and draft issues now correctly leave the posted-return empty state visible.

- Replaced hard-coded Financial Reporting VAT/close readiness labels with live VAT return and fiscal close-checklist queries; locked VAT working papers are labeled as not filed, and period-specific readiness states have component and browser coverage.

- Expanded shared TanStack Query hook tests to cover disabled document queries and verify failed mutations do not invalidate cached lists; documented the shared query data layer.

- Extracted the Accounting Balance Sheet display into a tested account table with an explicit empty state; together with the Trial Balance extraction, the Accounting page is now 705 lines.

- Extracted the Accounting Trial Balance table into a typed report component with coverage for account lines, debit/credit totals, and empty periods; the Accounting page is now 739 lines.

- Extracted the Supplier Credit Notes register into a tested component preserving preparer cancellation, separate approver posting, administrator cancellation, and loading/empty states; the page is now 715 lines.

- Extracted the Sales Credit & Pipeline analytics display into a tested panel with order/invoice summaries and loading, retryable error, and empty states; the Sales page is now 811 lines.

- Extracted the CRM lead register into a tested component with search, stage-change, convert, archive, permission, and loading/error/empty-state coverage; the CRM page is now 803 lines.

- Extracted the Users active-session panel into a tested component with loading, retryable error, empty, device summary, and revoke delegation states; the page is now 974 lines.

- Extracted the Procurement supplier health cards into a tested component with score, credit, payment-term, loading, and empty-state coverage; the page is now 580 lines.

- Extracted Driver Stock location, vehicle-balance, and physical count session registers into tested components with loading/empty states and count/review action permission coverage; the page is now 666 lines and still needs further decomposition.

- Extracted the Users register's URL-filter controls, table, loading/error/empty states, confirmation-gated deactivation, and pagination into a tested component; the Users page is now 978 lines.
- Refined the sidebar into styled module dropdown rows and nested, expandable submodule rows with active path emphasis and branch connectors; added deep-link ancestor expansion coverage.
- Styled registry navigation with distinct active module rows, nested submodule rows, permission-filtered tree connectors, and accessible submodule dropdowns; deep-link tests confirm ancestor groups expand for Driver Stock.
- Added an icon-led dropdown row and rotating chevron for each registry-driven sidebar module; added an interaction test for opening and closing module groups and locating Multi-currency.
- Moved Payroll run creation and approval, lock, post, and release transitions into shared TanStack Query mutations that invalidate payroll runs and selected details; added mutation coverage.
- Moved eTIMS initialization/connection checks, M-Pesa callback-token rotation, and notification-template saves into shared TanStack Query mutations that invalidate Settings; added action coverage and Settings UAT documentation.
- Moved My Work leave, leave encashment, employee claim, and profile-change submissions into shared query mutations with employee workspace invalidation; added action coverage and HR UAT evidence.
- Moved Expense claim receipt uploads to a shared TanStack Query action hook that invalidates the expense summary; added mutation coverage and Expenses module/UAT documentation.
- Moved Delivery proof attachment uploads to a shared TanStack Query action hook that invalidates the delivery register; added unit coverage and Delivery module/UAT documentation.
- Moved Driver & Warehouse Stock vehicle, transfer, and stocktake writes into shared TanStack Query mutation hooks with workspace and transfer invalidation; added mutation coverage and driver-stock module/UAT documentation.
- Extracted the Accounts Payable supplier payment register into `features/accounts-payable/components/SupplierPaymentsTable.tsx`, preserving approval-gated posting and adding explicit loading/empty states. Added payment row, action permission, and state tests.
- Extracted the Inventory transfer dialog into `features/inventory/components/InventoryTransferDialog.tsx`, exposed its existing transfer notes field, and gated the action by `inventory.adjust`. Updated transfer dispatch/receipt API permissions to `inventory.adjust`/`inventory.approve` and added route, component, and browser coverage.
- Extracted the Inventory stock table into `features/inventory/components/InventoryStockTable.tsx`; filtering, URL-backed pagination, and row data remain page-owned. Added row, low-stock, price, expiry, loading, empty-filter, and query-error tests.
- Extracted Inventory reorder and expiry panels into `features/inventory/components/InventoryStockInsights.tsx`; calculations remain in the page. Added component coverage for suggestion/expiry rows and loading, error, and empty states.
- Extracted Inventory's rule-based findings queue into `features/inventory/components/InventoryFindingQueue.tsx`; the page retains analysis/review mutations and passes action callbacks. Added coverage for findings, empty/loading states, disabled analysis, and delegated reviews.
- Extracted Inventory stock summary cards into `features/inventory/components/InventorySummaryCards.tsx`, preserving loading, unavailable, and expiry-tracking states with component coverage.
- Reworked Procurement supplier maintenance into a feature dialog with RHF/Zod validation and query-backed payment-term selection. The form now persists `payment_terms_id`, validates shared Kenyan supplier fields, invalidates supplier queries after mutations, and removes the unsaved opening-balance input. Added unit, backend permission, and browser journey coverage.
- Extracted the Procurement supplier directory table into `features/procurement/components/SupplierDirectory.tsx`, preserving loading and empty states, payment-term labels, and delegated create/edit/delete actions. Added component tests for the displayed terms and loading/empty states.
- Extracted the Procurement purchase-order filters, table, pagination, and approve/receive action controls into `features/procurement/components/PurchaseOrdersTable.tsx`; added component tests for row rendering, receive delegation, and loading/empty states.
- Extracted the Goods Receipts history panel into `features/procurement/components/GoodsReceiptsTable.tsx`, with coverage for posted receipt details and its empty state. The Procurement browser journey now checks the direct receipts tab and captures its loaded empty state.
- Extracted purchase-order goods receipt line entry into `features/procurement/components/GoodsReceiptDialog.tsx`; the page retains outstanding-quantity validation, maker authorization, and posting. Added interaction tests and browser coverage for quantity/inspection entry without changing receipt posting rules.

## Phase 1 navigation foundation

- Moved Users role creation, user deactivation, MFA setup/verification, IP allowlist create/delete, and session revocation to shared TanStack Query mutations with related query invalidation; added hook and Playwright coverage plus UAT steps.
- Converted user invitations to React Hook Form and Zod with email and Kenyan phone validation; removed the submitted password from the user-created event context.
- Converted role creation, IP allowlist, and MFA setup/verification inputs to RHF/Zod, including IPv4/IPv6 CIDR and six-digit code validation.
- Moved Accounts Payable supplier tax residency updates to a TanStack Query mutation that invalidates the payable snapshot after saving evidence.
- Moved dashboard eTIMS retry actions to a TanStack Query mutation that invalidates dashboard data instead of patching the exception cache locally.
- Moved HR employee account linking to a TanStack Query mutation that refreshes the employee register after success.
- Reconciled the known applied migration 130 checksum and added a forward-only repair for the missing finance budget permission. Applied migrations 131–133 and verified the API readiness and frontend authentication proxy.
- Added a registry-backed module tree for sidebar navigation, route authorization, dashboard cards, breadcrumbs, and the command palette. Added finance access for Multi-currency and canonical cross-linking for Receivables.
- Expanded the registry to the supplied Round 4 module tree with canonical cross-links and guarded placeholders for registered workspaces without a dedicated screen. Registered Stock Analysis and added its Inventory Reports link.
- Moved CRM leads to `/sales/crm/leads` under the `/sales/crm` workspace; nested Sales routes render through the route outlet and direct URL entry remains supported.
- Kept HR attendance and leave as validated, URL-backed tabs, and redirected the legacy `/leave-attendance` route to `/hr?tab=leave`.
- Converted CRM lead, activity, opportunity, quotation, and quotation-to-order forms to RHF/Zod with Kenyan phone, exact KES, quantity scale, discount range, date, and required-selection validation.
- Converted expense claim and reimbursement forms to RHF/Zod with exact KES and date validation; the reimbursement journey verifies the idempotency header on both claim and payment POSTs.
- Converted bank statement reconciliation import to RHF/Zod, validated real calendar dates and statement arithmetic, and verified an idempotent CSV import browser journey.
- Converted Accounts Payable bill and supplier payment submissions to RHF/Zod validation, including date ordering, quantity/price scale, valid account and positive allocation rules; added a browser journey for supplier payment idempotency.
- Converted Tax Management withholding category and WHT remittance submissions to RHF/Zod, retaining user-configured rates and validating precision, date ordering, ledger account selection, and remittance selection.
- Converted Supplier Credit Notes draft submission to RHF/Zod with four-decimal quantity validation, exact-cent settlement balancing, conditional refund/unapplied account requirements, and paired court-dispute evidence fields.
- Converted Sales order creation to RHF/Zod submission and added real calendar-date validation to shared sales date schemas.
- Converted Sales target and commission-plan forms to RHF/Zod with amount precision, percentage, and date-range validation; added idempotent submission coverage.
- Converted the five HR workflow forms (claims, profile changes, payroll leave rules, future changes, and retention policies) to RHF/Zod. Validation is generic and leaves policy values unchanged.
- Added a registry guard that fails if an application route file exceeds 400 lines.
- Extracted the Accounts Payable payment workflow into `features/accounts-payable/components/SupplierPaymentForm.tsx`; the page is now 889 lines (down from 1,042) without changing its RHF submission flow.
- Extracted the supplier bill draft workflow into `features/accounts-payable/components/SupplierBillForm.tsx`; the Accounts Payable page is now 657 lines and the bill draft journey covers account coding and idempotent creation.
- Extracted HR payroll rendering into `features/hr/PayrollTab.tsx` and added a deep-link browser journey covering payroll run selection, statutory summary, remittance register, and payslips. Payroll calculation and statutory values were not changed; the parent HR page remains 1,265 lines and needs further extraction.
- Extracted HR attendance rendering into `features/hr/AttendanceTab.tsx`; a direct-link browser journey verifies the attendance tab, employee, department, and clock-in value. The HR parent page is now 1,221 lines and needs further extraction.
- Extracted the HR employee register into `features/hr/components/EmployeeRegisterTab.tsx`, preserving URL-backed search, department, sort, and paging state plus lifecycle, onboarding, and account-link actions. The page is now 1,132 lines after formatting; the browser suite verifies a shared employee search URL.
- Extracted the HR leave register into `features/hr/LeaveTab.tsx` and added a direct-link browser journey for employee, leave type, date, and status rendering. The HR parent page is now 1,088 lines.
- Extracted HR recruitment overview rendering into `features/hr/RecruitmentTab.tsx`; the new browser journey checks requisition detail and vacancy/candidate/open-role summaries. The HR page is now 1,027 lines.
- Extracted the employee onboarding dialog into `features/hr/components/EmployeeOnboardingDialog.tsx`, leaving the existing data loading and save handlers in the parent. Added a browser journey that loads checklist/documents and verifies the saved checklist payload and status. The HR page is now 906 lines.
- Extracted the employee lifecycle dialog into `features/hr/components/EmployeeLifecycleDialog.tsx`. Existing distinct request/approve permissions, five-character decision note requirement, and effective-date apply guard remain in place; the browser journey verifies the pending-history controls. The HR page is now 678 lines.
- Moved employee lifecycle and onboarding state/API workflows into `features/hr/hooks/useEmployeeLifecycle.ts` and `useEmployeeOnboarding.ts`; added unit cases for lifecycle requested-value mapping. The HR parent is now 499 lines.
- Extracted payroll queries and response mapping into `features/hr/hooks/useHrPayroll.ts`, with normalization unit coverage, and moved employee account linking into its own dialog component. The HR parent is now 400 lines.
- Added `finance.ap.view`, `finance.ap.create`, and `finance.ap.approve` permissions in migration 132, carried forward existing finance and procurement grants, secured AP lookup reads, and gated creation/posting controls by permission.
- Verified after the latest HR extraction: frontend unit tests (124/124), lint, TypeScript, production build, production-build Playwright (23/23), and targeted backend permission/storage checks (5/5) pass. Backend unit tests exited with database-backed failures due to the local migration 130 checksum mismatch; backend e2e encountered repeated bootstrap failures and was stopped.
- Extracted inventory stock, warehouse, and catalog queries and stock-row normalization into `features/inventory/hooks/useInventoryWorkspace.ts`; added normalization unit coverage and a Storekeeper browser journey. Remaining inventory presentation and workflows still need further splitting.
- Latest verification checkpoint: frontend unit tests pass (125/125), lint, TypeScript and production build pass; production-build Playwright passes (24/24), including the Storekeeper inventory journey with axe. Backend unit tests pass 169/174; five database-backed tests fail on the known migration 130 checksum mismatch. Backend e2e was stopped after repeated database bootstrap failures from the same mismatch.
- Extracted Master Data CSV parsing and import submission into `features/master-data/hooks/useMasterDataImport.ts` and the upload controls into `components/MasterDataImportPanel.tsx`. The parser now handles quoted commas and escaped quotes; successful imports invalidate the corresponding customer or item query. Added parser tests and an Owner browser journey.
- Verified latest work: frontend tests (127/127), lint, TypeScript, production build, production-build Playwright (25/25), and targeted backend permission/storage tests (5/5) pass. Backend unit tests pass 169/174; the five failures reference the local migration 130 checksum mismatch. Backend e2e was stopped after repeated bootstrap failures with the same mismatch.
- Extracted VAT rate history into `features/master-data/components/TaxSettingsPanel.tsx`, covered configured-rate validation and the VAT0 zero-only rule with unit tests, and added an Owner browser journey for invalid rejection and dated version creation. The Master Data page is now 1,135 lines.
- Verified after the VAT panel split: frontend tests (134/134), lint, TypeScript, production build, and production-build Playwright (26/26) pass. Targeted backend permission/storage checks pass (5/5). Full backend unit tests pass 169/174; five database-backed tests fail due to migration 130's local checksum mismatch. Backend e2e was stopped after repeated bootstrap failures with the same mismatch.
- Extracted the Master Data product item list/editor into `features/master-data/components/ItemsPanel.tsx` and shared labeled fields in `MasterDataField.tsx`. Added tests for item payload normalization and an Owner create-item browser journey. The Master Data feature page is now 731 lines; the item panel is 396 lines.
- Constrained the long product editor dialog to the viewport and enabled internal scrolling so lot-tracking settings are reachable on smaller screens. Verified the item journey and full production browser suite (28/28), frontend unit tests (138/138), lint, TypeScript, and production build.
- Extracted the Master Data customer/supplier lists and forms into `features/master-data/components/PartyPanel.tsx`. Converted the form to React Hook Form and Zod with shared KRA PIN, Kenyan phone, and exact-cent money validation; added payload unit tests and a browser journey for invalid rejection and both create flows. The feature page is now 493 lines and the party panel is 239 lines.
- Extracted Master Data warehouse listing and editing into `features/master-data/components/WarehousesPanel.tsx`, converted the form to React Hook Form and Zod with Kenyan phone validation, and covered payload mapping with unit tests and an Owner browser journey. The workspace page is now 300 lines.
- Verified after the warehouse extraction: frontend tests (140/140), lint, TypeScript, production build, production-build Playwright (29/29), and targeted backend permission/storage checks (5/5) pass.
- Converted the VAT rate editor to React Hook Form/Zod with real date and configured-rate validation, and moved saving to the shared action hook with tax-rate query invalidation. Added schema tests without hard-coding statutory rates.
- Verified after the VAT form/data-layer update: frontend tests (145/145), lint, TypeScript, production build, and production-build Playwright (29/29) pass. Full backend tests remain blocked by the migration 130 checksum mismatch.
- Added the initial Phase 1 permission migration and role templates, plus planned routes for Pricing, Sales Targets, RFQ, and Recruitment.
- Added registry/permission seed tests and a Phase 1 navigation UAT script. Existing large route files and remaining Phase 1 frontend/data-layer work are still in progress.
- Replaced in-memory platform approval, attachment, organization hierarchy, branch dimension, and reminder storage with PostgreSQL-backed operations in migration 131. Approval actions lock their request row, and these write routes emit audit events.
- Added a regression test that rejects module-level mutable business storage in backend services. Its current scan passes.

## Phase 2 controls

- Added inventory valuation reconciliation, server-side issue costing, stock count journals, price-list enforcement, discount approval, customer credit controls, mapped customer receipts, tills, and on-account receipt allocation.
- Added granular sales permissions and a maker-checker policy table; see [ROLE-MATRIX.md](backend/docs/ROLE-MATRIX.md).
- Added transaction-scoped, year-based sequence allocation, posting-time invoice and credit-note numbers, and hard-delete guards for numbered documents; see [DOCUMENT-NUMBERING.md](backend/docs/DOCUMENT-NUMBERING.md).
- Added minor-unit money helpers, half-up line rounding and exact GL balance validation; see [ROUNDING-POLICY.md](backend/docs/ROUNDING-POLICY.md).
- Applied exact minor-unit arithmetic to customer receipt allocations/statements and supplier return credit notes; added multi-invoice payment-on-account coverage.
- Added master-data usage guards, KRA PIN validation, VAT registration fields, and tax-invoice customer flags; see [MASTER-DATA-GUARDS.md](backend/docs/MASTER-DATA-GUARDS.md).
- Extracted the Inventory search, category, warehouse, and sort controls into `features/inventory/components/InventoryStockFilters.tsx`; page state remains URL-backed and the inventory page is now 387 lines. Added a focused component test.
- Extracted Inventory stock filters into a tested feature component and Route Closures register/review table into `features/route-closures/components/RouteClosureRegister.tsx`, preserving existing URL state, approval gates, and exception-note requirements. Added a Route Closures reviewer browser journey.
- Extracted the invoice register's search, sort, table, row selection, and pagination into a tested feature component; invoice create/detail workflows remain connected through page callbacks.
- Extracted Sales Orders filters, table, row selection, workflow action controls, export action, and pagination into a tested feature component; the page retains the workflow handlers and permission decisions.
- Extracted the invoice create dialog into `features/invoices/components/InvoiceCreateDialog.tsx`; customer/date/line editing and tax summary are tested, while query-driven tax preview and posting remain in the page workflow.
- Extracted invoice detail, verification, M-Pesa request, and status-gated actions into `features/invoices/components/InvoiceDetailDialog.tsx`; added component permission/state tests and an invoice verification browser journey.
- Migrated user invitation creation to a tested TanStack Query action that invalidates the shared user-list query after success.
- Migrated role permission updates to a tested TanStack Query action that invalidates the current user's role/permission query after saving.
