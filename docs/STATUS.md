# Implementation status

Status measured 2026-12-12. `Built` means the complete sub-module acceptance in [SCOPE.md](./SCOPE.md) has been executed. P2.1 CRM is marked Built after migrated database, API, unit and browser evidence. Other rows remain Partial or Not built until their acceptance slices are executed. `Partial` means an existing route or screen is present, but the complete acceptance is not evidenced. `Not built` means the registered route presents the standard placeholder.

The frontend suite passed twice consecutively (94 files, 278 tests each), and the full Playwright suite passed twice consecutively (88 tests each). The registry/navigation suite passed 20/20 tests. The document endpoint guard and renderer validation passed 3/3 focused backend tests; the existing PDF renderer test passed 1/1. The migration guard most recently validated 147 migration files against `origin/main`. Current focused checks also pass: supplier cheque approval UI (5 tests), fixed-asset approval UI (5 tests), approval/platform backend tests (32 tests), and expense/cheque approval backend tests (3 tests). These results do not prove every production workflow or clean-database acceptance.

| Module | Sub-module | Status | Evidence |
|---|---|---|---|
| Sales | POS | Built | [P2.4 POS migration](../backend/migrations/157_p2_pos_completion.sql), [split-tender/offline/till routes](../backend/src/routes/v1/sales.js), [POS UI](../src/features/pos/page.tsx), [POS browser journey](../e2e/pos-checkout.spec.ts), and [P2.4 tests](../backend/test/p2-pos.test.js); live split tender, offline queue and till report evidence passes. |
| Sales | Customer Relationship Management | Built | [P2.1 CRM migration](../backend/migrations/153_p2_crm_completion.sql), [CRM API](../backend/src/routes/v1/crm.js), [CRM service](../backend/src/services/crmSalesService.js), [CRM browser journey](../e2e/crm-workflow.spec.ts), and [P2.1 completion tests](../backend/test/p2-crm-completion.test.js); lead/quote/customer-360/complaint/visit workflows were executed against the migrated API and browser. |
| Sales | Sales Orders | Built | [P2.2 order migration](../backend/migrations/154_p2_sales_order_versioning.sql), [amend/cancel routes](../backend/src/routes/v1/sales.js), [sales order browser journey](../e2e/sales-order.spec.ts), and [P2.2 tests](../backend/test/p2-sales-invoicing.test.js); live API amendment and cancellation evidence passed. |
| Sales | Invoicing | Built | [P2.2 debit-note migration](../backend/migrations/155_p2_sales_documents.sql), [debit-note and invoice routes](../backend/src/routes/v1/sales.js), [invoice browser journey](../e2e/invoices-detail.spec.ts), [document engine](../backend/src/services/documentEngine.js), and P2.2 eTIMS pending-banner implementation; live debit-note GL posting passed. |
| Sales | Delivery Management | Built | [P2.3 delivery migration](../backend/migrations/156_p2_delivery_completion.sql), [dispatch/proof/load routes](../backend/src/routes/v1/sales.js), [delivery UI](../src/features/delivery/page.tsx), [route closure browser journey](../e2e/route-closures.spec.ts), and [driver stock browser journey](../e2e/driver-stock-actions.spec.ts); live dispatch/load/fail/redelivery smoke checks pass. |
| Sales | Sales Returns | Built | [P2.5 migration](../backend/migrations/158_p2_sales_returns_completion.sql), [return/refund routes](../backend/src/routes/v1/sales.js), [customer returns UI](../src/features/customer-credit-notes/page.tsx), [P2.5 browser journey](../e2e/customer-returns.spec.ts), and [P2.5 tests](../backend/test/p2-sales-returns.test.js); live approval, receive and dual-approved refund evidence passes. |
| Sales | Receivables | Built | [P2.6 migration](../backend/migrations/159_p2_receivables_completion.sql), [receivables routes](../backend/src/routes/v1/sales.js), [receivables UI](../src/features/accounts-receivable/page.tsx), [P2.6 browser journey](../e2e/accounts-receivable.spec.ts), and [P2.6 tests](../backend/test/p2-receivables.test.js); live collector, dunning and credit-hold checks pass. |
| Sales | Pricing and Discounts | Built | [P2.7 migration](../backend/migrations/160_p2_pricing_completion.sql), [price/promotion routes](../backend/src/routes/v1/sales.js), [pricing UI](../src/features/sales/pricing/SalesPricingPage.tsx), [P2.7 tests](../backend/test/p2-pricing.test.js); live versioned price-list and dual-approved promotion evidence passes. |
| Sales | Sales Targets and Commission | Built | [P2.8 migration](../backend/migrations/161_p2_targets_commissions_completion.sql), [target/commission API](../backend/src/routes/v1/crm.js), [performance service](../backend/src/services/salesPerformanceService.js), [target UI](../src/features/sales/targets/SalesTargetsPage.tsx), and [P2.8 tests](../backend/test/p2-targets-commissions.test.js); migration 161 is applied and Excel target import, target versions, achievement, clawbacks and approved payroll-linked statements are implemented. |
| Sales | Sales Reports | Built | [Sales analytics API](../backend/src/routes/v1/reports.js), [reporting service](../backend/src/services/reportingService.js), [sales report screen](../src/features/sales/reports/SalesReportsPage.tsx), and [P2.9 tests](../backend/test/p2-sales-reports.test.js); customer/rep/branch/product/category/route drill-down, returns, receipts, eTIMS status and XLSX/PDF exports are implemented. |
| Inventory | Inventory Master | Partial | [Registry and route assertions](../src/config/modules.test.ts); full inventory workflow not verified. |
| Inventory | Stock Receiving | Partial | [Registry and permission assertions](../src/config/modules.test.ts); full receiving workflow not verified. |
| Inventory | Stock Transfer | Partial | [Canonical registry entry](../src/config/modules.ts); full transfer workflow not verified. |
| Inventory | Stock Taking | Partial | [Registry and permission assertions](../src/config/modules.test.ts); full stocktake workflow not verified. |
| Inventory | Expiry | Partial | [Canonical registry entry](../src/config/modules.ts); full lot disposition workflow not verified. |
| Inventory | Reorder Points and Replenishment | Partial | [Canonical registry entry](../src/config/modules.ts); full replenishment workflow not verified. |
| Inventory | Valuation | Partial | [Canonical registry entry](../src/config/modules.ts); full valuation workflow not verified. |
| Inventory | Returns | Partial | [Canonical registry entry](../src/config/modules.ts); full returns workflow not verified. |
| Inventory | Inventory Reports | Partial | [Registry and route assertions](../src/config/modules.test.ts); full report acceptance not verified. |
| Finance and Accounting | General Ledger | Partial | [Registry and route assertions](../src/config/modules.test.ts); full accounting acceptance not verified. |
| Finance and Accounting | Accounts Receivable | Partial | [Canonical cross-link](../src/config/modules.ts) to Sales Receivables; no duplicate screen. |
| Finance and Accounting | Accounts Payable | Partial | [Registry and route assertions](../src/config/modules.test.ts), [cheque approval UI test](../src/features/accounts-payable/components/SupplierPaymentsTable.test.tsx), and [cheque workflow backend test](../backend/test/supplier-cheque-approval.test.js); full accounting acceptance not verified. |
| Finance and Accounting | Cash and Bank | Partial | [Canonical registry entry](../src/config/modules.ts); full accounting acceptance not verified. |
| Finance and Accounting | Budget and Forecasting | Partial | [Canonical registry entry](../src/config/modules.ts) and [budget approval backend tests](../backend/test/budget-forecast-approval.test.js); full budget workflow not verified. |
| Finance and Accounting | Fixed Assets | Partial | [Registry and route assertions](../src/config/modules.test.ts), [asset approval UI tests](../src/features/assets/components/AssetRegister.test.tsx), and approval transitions in [platform backend tests](../backend/test/phase-b-platform-services.test.js); full asset lifecycle not verified. |
| Finance and Accounting | Tax Management | Partial | [Canonical registry entry](../src/config/modules.ts); no Kenyan statutory result is claimed here. |
| Finance and Accounting | Expenses | Partial | [Canonical registry entry](../src/config/modules.ts); full expense workflow not verified. |
| Finance and Accounting | Payroll Accounting | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Finance and Accounting | Financial Reporting | Partial | [Canonical registry entry](../src/config/modules.ts); full drill-down and export acceptance not verified. |
| Finance and Accounting | Multi-currency | Partial | [Registry permission test](../src/config/modules.test.ts); live role journey not verified. |
| Finance and Accounting | Audit and Compliance | Partial | [Canonical cross-link](../src/config/modules.ts) to the Platform Audit Logs screen. |
| Finance and Accounting | Finance Reports | Partial | [Registry and route assertions](../src/config/modules.test.ts); full report acceptance not verified. |
| Purchase and Procurement | Supplier Management | Partial | [Registry and route assertions](../src/config/modules.test.ts); full supplier workflow not verified. |
| Purchase and Procurement | Purchase Requisitions | Partial | [Registry and route assertions](../src/config/modules.test.ts); full approval workflow not verified. |
| Purchase and Procurement | Requests for Quotation | Not built | [Registered placeholder route](../src/routes/_app.procurement.rfq.tsx) uses the [standard not-built state](../src/components/PlannedModulePage.tsx). |
| Purchase and Procurement | Purchase Orders | Partial | [Registry and route assertions](../src/config/modules.test.ts); full purchasing workflow not verified. |
| Purchase and Procurement | Goods Received | Partial | [Canonical cross-link](../src/config/modules.ts) to Inventory Stock Receiving. |
| Purchase and Procurement | Supplier Invoicing | Partial | [Canonical cross-link](../src/config/modules.ts) to Finance Accounts Payable; three-way match acceptance not verified. |
| Purchase and Procurement | Purchase Returns | Partial | [Canonical registry entry](../src/config/modules.ts); full purchasing workflow not verified. |
| Purchase and Procurement | Procurement Approval | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Purchase and Procurement | Contracts and Tenders | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Purchase and Procurement | Cost and Expense Allocation | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Purchase and Procurement | Procurement Reports | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | Employee Management | Partial | [Registry and route assertions](../src/config/modules.test.ts); full employee lifecycle not verified. |
| Human Resource | Recruitment and Hiring | Partial | [HR URL-tab registry assertions](../src/config/modules.test.ts); full recruitment workflow not verified. |
| Human Resource | Attendance and Time | Partial | [HR URL-tab registry assertions](../src/config/modules.test.ts); full attendance workflow not verified. |
| Human Resource | Leave Management | Partial | [HR URL-tab registry assertions](../src/config/modules.test.ts); full leave workflow not verified. |
| Human Resource | Payroll Management | Partial | [Registry and route assertions](../src/config/modules.test.ts); full payroll run acceptance not verified. |
| Human Resource | Performance Management | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | Training and Development | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | Discipline and Compliance | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | Employee Self-Service | Partial | [Registry and route assertions](../src/config/modules.test.ts); full employee self-service acceptance not verified. |
| Human Resource | Benefits and Claims | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | Organisation Structure | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Human Resource | HR Reports | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Platform and Administration | Approvals Inbox | Partial | [Registry and route assertions](../src/config/modules.test.ts) and [approval engine backend tests](../backend/test/phase-b-platform-services.test.js); full workflow coverage and all-document timelines not verified. |
| Platform and Administration | Documents | Partial | [Ten-type P1 PDF engine tests](../backend/test/document-engine-p1.test.js), [document engine](../backend/src/services/documentEngine.js), [PDF API](../backend/src/routes/v1/platform.js), and [DocumentViewer](../src/features/documents/DocumentViewer.tsx); all remaining catalogue types and clean-database verification are not complete. |
| Platform and Administration | Master Data | Partial | [Registry and route assertions](../src/config/modules.test.ts); full master-data acceptance not verified. |
| Platform and Administration | Users and Roles | Partial | [Canonical registry entry](../src/config/modules.ts); role-specific browser acceptance not verified. |
| Platform and Administration | Audit Logs | Partial | [Registry and route assertions](../src/config/modules.test.ts); complete audit coverage not verified. |
| Platform and Administration | Integrations | Partial | [Canonical registry entry](../src/config/modules.ts); external provider certification is not verified. |
| Platform and Administration | Import | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); no registered route screen exists. |
| Platform and Administration | Settings | Partial | [Registry and route assertions](../src/config/modules.test.ts); deployment configuration is not verified. |

## Known verification gaps

- The most recent recorded GitHub CI run (`48643036754`) failed at `npm audit --audit-level=high`; backend tests were not reached in that run.
- A prior backend end-to-end run had six failures: expense-claim not-found assertion, GL rebuild mismatch, reorder suggestion mismatch, payroll run fiscal-period error, payroll remittance fiscal-period error, and seeded-role permission-combination failure. These were not re-run as part of the scoped checks above.
- The previous local-schema inspection recorded RLS on 15 of 242 `erp_` tables. This is not complete RLS coverage and was not re-measured for this status update.
- P1.1 is partially complete: bad-debt write-off and petty-cash replenishment now have database-backed request/post lifecycles, approval transitions, and screens in the Sales and Cash & Bank modules. The required every-document timeline coverage is not yet evidenced.
- P1.2 is Built for the ten required P1 document types: real-record loaders, QR verification, object-storage persistence and DocumentViewer are implemented and verified by clean database and PDF tests.
- P1.4 is Built: [migration 150](../backend/migrations/150_force_tenant_rls_all_tables.sql) forces company policies dynamically for every `erp_%` table with `company_id`; app/worker/migration roles and direct app-role isolation were verified.
- P1.3 is Built for implemented attachment surfaces: migration-backed attachments, local/S3 storage, checksums, MIME/size limits, signed URLs, soft deletion, and shared panels for suppliers, assets, employees, candidates, contracts and delivery/expense documents are wired. Remaining legacy screen inventory should use the same shared panel.
- P1.6 is Built: department, position, grade and cost-centre tables/APIs and an organisation structure HR tab with reporting-line and org-chart views are implemented.
- P1.7 is Built: import templates/dry-run/job records/row reports and rollback actions, opening-balance journal import, persisted notifications, unread count and notification preference APIs are implemented.
- P1.5 is Built: branch/cost-centre/department journal dimensions, dimension balance rebuild, branch-filtered trial balance and live posting integration are implemented and unit/E2E verified.
- P2.1 CRM is Built: migration 153 adds CRM revisions, customer visit reports and complaint audit fields; lead conversion, quotation lifecycle, complaints, customer 360 and visit reports are covered by unit/API/browser evidence.
- P2.2 Sales Orders and Invoicing is Built: migrations 154–155 add versioned order amendments/backorders and debit-note records; amendment/cancellation APIs, debit-note GL posting, browser journeys and eTIMS pending banner evidence pass.
- P2.3 Delivery Management is Built: migration 156 adds proof metadata, dispatch/load sheets and re-delivery records; FEFO pick assignment, dispatch/load/fail/redelivery APIs, route closure and driver stock browser journeys pass.
- P2.4 POS is Built: migration 157 adds split tenders, till movements/reports and offline fiscalisation queue; live split-tender/offline/report APIs, POS UI and browser checkout pass.
- P2.5 Sales Returns is Built: migration 158 adds goods returns and refunds; live approval/receive/refund, disposition, credit-note and browser evidence pass.
- P2.6 Receivables is Built: migration 159 adds collector assignments, dunning schedules and credit reviews; live receipt/register/dunning/hold evidence and browser journey pass.
- P2.7 Pricing and Discounts is Built: migration 160 adds price-list versions and promotion usage/approval fields; live price-list creation and dual-approved promotion evidence pass.
- P2.8 Sales Targets and Commission is Built: migration 161 adds target versions and payroll-linked commission statements; Excel import, tier/clawback statement generation and live target/return achievement evidence pass.
- P2.9 Sales Reports is Built: the sales analytics API and report screen provide dimension drill-down, receipt/return/eTIMS summaries and XLSX/PDF exports.
- Clean-database sales end-to-end verification is currently blocked by migration `098_delivery_proof_attachments.sql` having a recorded checksum that differs from the shipped file. The migration history was not edited or bypassed.
- Production deployment remains gated. The production company code has not been confirmed.
