# Implementation status

Status measured 2026-12-11. `Built` means the complete sub-module acceptance in [SCOPE.md](./SCOPE.md) has been executed. No sub-module is marked Built: this checkout has not been run through a clean clone, migration, seed, browser journey, and end-to-end acceptance for every row. `Partial` means an existing route or screen is present, but the complete acceptance is not evidenced. `Not built` means the registered route presents the standard placeholder.

The frontend suite passed twice consecutively (94 files, 278 tests each), and the full Playwright suite passed twice consecutively (88 tests each). The registry/navigation suite passed 20/20 tests. The document endpoint guard and renderer validation passed 3/3 focused backend tests; the existing PDF renderer test passed 1/1. The migration guard validated 146 migration files against `origin/main`. These results do not prove every production workflow or clean-database acceptance.

| Module | Sub-module | Status | Evidence |
|---|---|---|---|
| Sales | POS | Partial | [Registry and route assertions](../src/config/modules.test.ts); full business workflow not verified. |
| Sales | Customer Relationship Management | Partial | [Registry and route assertions](../src/config/modules.test.ts); full business workflow not verified. |
| Sales | Sales Orders | Partial | [Registry and route assertions](../src/config/modules.test.ts); full business workflow not verified. |
| Sales | Invoicing | Partial | [Registry and route assertions](../src/config/modules.test.ts); document generation returns 501 until a real loader is registered. |
| Sales | Delivery Management | Partial | [Registry and legacy-route assertions](../src/config/modules.test.ts); full delivery workflow not verified. |
| Sales | Sales Returns | Partial | [Registry and route assertions](../src/config/modules.test.ts); full return workflow not verified. |
| Sales | Receivables | Partial | [Canonical registry entry](../src/config/modules.ts); full collections workflow not verified. |
| Sales | Pricing and Discounts | Partial | [Registry and route assertions](../src/config/modules.test.ts); full pricing workflow not verified. |
| Sales | Sales Targets and Commission | Partial | [Canonical registry entry](../src/config/modules.ts); full target and payroll workflow not verified. |
| Sales | Sales Reports | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); report route has no implemented screen. |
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
| Finance and Accounting | Accounts Payable | Partial | [Registry and route assertions](../src/config/modules.test.ts); full accounting acceptance not verified. |
| Finance and Accounting | Cash and Bank | Partial | [Canonical registry entry](../src/config/modules.ts); full accounting acceptance not verified. |
| Finance and Accounting | Budget and Forecasting | Partial | [Canonical registry entry](../src/config/modules.ts); full budget workflow not verified. |
| Finance and Accounting | Fixed Assets | Partial | [Registry and route assertions](../src/config/modules.test.ts); full asset lifecycle not verified. |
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
| Platform and Administration | Approvals Inbox | Partial | [Registry and route assertions](../src/config/modules.test.ts); full workflow coverage not verified. |
| Platform and Administration | Documents | Not built | [Standard not-built state](../src/components/PlannedModulePage.tsx); the PDF endpoint returns 501 without a real loader. |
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
- Production deployment remains gated. The production company code has not been confirmed.
