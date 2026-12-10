# Phase 1 role templates

Migration `143_phase1_submodule_permissions.sql` adds per-entry `view`, `create`, `edit`, and `approve` codes using `<module>.<sub_module>.view|create|edit|approve`. It maps prior role grants to scoped codes without deleting role assignments. Sensitive workspace views are excluded from generic module-level carry-forward and are assigned only to the templates that explicitly include them.

The registry consumes scoped view codes to decide sidebar visibility and route access. Existing backend routes and UI action controls still use legacy permission codes in multiple modules. Migration 130 also assigned broad legacy action grants to seeded role templates, and migration 143 does not revoke them. Therefore, the action column below is the intended scoped mapping, not a guarantee of effective least-privilege enforcement. Task 1.4 remains incomplete until the legacy grants are reconciled safely and the API routes and action controls enforce the scoped codes.

| Role template | Scoped view access | Scoped actions |
| --- | --- | --- |
| Owner | All registry sub-modules | Approve all sub-modules; no day-to-day create |
| Sales Representative | POS, CRM, Sales Orders, Delivery, Pricing, Targets (own), Sales Reports, Receivables, Inventory Item Master | Create Sales Orders |
| Cashier | POS, Receivables | Create POS/till transactions and Receivables receipts; no discount approval or price override |
| Sales Manager | All Sales and Inventory sub-modules, Financial Reporting | Approve discounts and Sales Order credit overrides |
| Storekeeper | All Inventory sub-modules; Procurement Purchase Requisitions | Create Procurement Purchase Requisitions; no Finance or HR |
| Procurement Officer | All Procurement and Inventory sub-modules | No approval grant above the configured threshold |
| Accountant | All Finance sub-modules, Sales, Inventory, and Procurement | No approve codes |
| Finance Manager | All registry sub-modules | Approve Finance workflows and HR Payroll |
| HR Officer | All HR sub-modules; Finance Expenses | Prepare Payroll |
| Employee | Employee Self-Service only (`hr.self.view`) | No registry sub-module actions |
| Auditor | View-only on every module, including Audit Logs | No create, edit, or approve |

`Sales Representative`, `Cashier`, `Sales Manager`, `Storekeeper`, `Procurement Officer`, `Accountant`, `Finance Manager`, `HR Officer`, `Employee`, and `Auditor` use the narrower scopes above when seeded by migration 130 and scoped by migration 143. Existing non-template roles retain scoped navigation for their prior non-sensitive module views. Prior `procurement.view` holders receive Inventory view codes for legacy Inventory workspaces; Inventory API routes themselves do not require `procurement.view`.

The following workspaces are sensitive and are not exposed by generic module views: Payroll, Payroll Accounting, Performance, Discipline and Compliance, Benefits and Claims, Audit Logs, Integrations, Import, and Users and Roles. Owner, Finance Manager, HR Officer, and Auditor receive the relevant views only as stated in the role table. The Auditor's personal-data access remains subject to masking and must not expose raw personal data.

Accounts Receivable remains canonical under Finance, with a Sales cross-link. The registry uses `finance.accounts_receivable.view` for that entry. Multi-currency uses `finance.multi_currency.view`.
