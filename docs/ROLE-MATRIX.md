# Canonical role view matrix

Migration `146_canonical_scope_permissions.sql` seeds the registry's canonical `view` codes and maps the role templates to their scoped navigation. It also seeds the `create`, `edit`, `approve`, and `manage` codes declared by the registry, but does not assign those new action codes to any role.

This is a navigation/view matrix, not proof of least-privilege action enforcement. Multiple APIs and UI controls still use legacy action codes, and earlier migrations assigned broad legacy permissions. Migration 146 deliberately preserves those assignments; it does not revoke or translate legacy action grants. Until each API route and UI control enforces the canonical action code and the legacy grants are reconciled safely, effective action access is **not verified**.

| Role template        | Canonical view scope                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner                | All registry sub-modules                                                                                                                                                        |
| Sales Representative | POS, Customer Relationship Management, Sales Orders, Delivery Management, Receivables, Pricing and Discounts, Sales Targets and Commission, Sales Reports, and Inventory Master |
| Cashier              | POS and Receivables                                                                                                                                                             |
| Sales Manager        | All Sales and Inventory sub-modules; Financial Reporting                                                                                                                        |
| Storekeeper          | All Inventory sub-modules; Purchase Requisitions                                                                                                                                |
| Procurement Officer  | All Procurement and Inventory sub-modules                                                                                                                                       |
| Accountant           | All Sales, Inventory, Finance, and Procurement sub-modules                                                                                                                      |
| Finance Manager      | All registry sub-modules                                                                                                                                                        |
| HR Officer           | All Human Resource sub-modules; Finance Expenses                                                                                                                                |
| Employee             | Employee Self-Service                                                                                                                                                           |
| Auditor              | All registry sub-modules; view-only canonical grants                                                                                                                            |

Recognized system templates are matched by both role name and template description before canonical view grants are added. Custom roles with legacy module-view grants receive corresponding canonical view grants. `procurement.view` maps to Procurement workspaces only; it is not used to authorize Inventory routes.

Accounts Receivable is canonical under Sales Receivables. Finance exposes a cross-link to that entry rather than a second screen. Multi-currency uses `finance.multi_currency.view`.

Per-sub-module completion and evidence are tracked in [STATUS.md](./STATUS.md). No sub-module is reported Built there without end-to-end execution.
