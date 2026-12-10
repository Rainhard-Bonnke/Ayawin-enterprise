# Migration and demo cleanup safety

## Migration 097

`097_remove_demo_fixture_data.sql` is now a no-op for new databases. It must not be used to clean a company during normal migration order.

The migration version shipped on the repository's `main` history targeted company code `MARTIN`. If that version ran, it:

- deleted payroll remittance payments, payroll remittances, payroll inputs, stock-ledger rows, employee lifecycle events, and employee onboarding records;
- marked payroll runs, stock balances, invoices, delivery notes and lines, sales orders and lines, quotations and lines, opportunities, leads, goods receipts and lines, purchase orders and lines, purchase requisitions and lines, attendance, leave applications and balances, employee contracts, payslips, employees, price-list items/lists, customers, vendors, and warehouses as deleted or inactive;
- created reversal journals for posted journals `JE-2026-0001` through `JE-2026-0003`, changed the originals to `reversed`, and zeroed the company's GL balance rows; and
- replaced the invoice status constraint.

This repository cannot identify every database on which the old migration ran. Treat the effects above as possible in any environment whose migration ledger records 097 as applied. Audit each environment and reconcile the generated reversal journals and affected balances before relying on its data. Do not rerun the old SQL.

The migration runner recognizes the recorded prior checksums already present in its compatibility list, including repository versions `09ba97...` and `a634fb...`. One additional checksum (`75e118...`) was already listed in the working migration runner but is not present in the committed repository history; it is retained for compatibility, not treated as proof of which SQL ran.

## Migration integrity

- Migration files require numeric prefixes. Duplicate prefixes are limited to the exact legacy pairs `046`, `066`, and `099`.
- Applied migration checksums are recorded in `erp_schema_migrations`. Existing null checksums are backfilled from the shipped file, then the checksum column is made non-null.
- CI compares migration files to the PR base (or previous push commit), rejects removal or edits to shipped files, and runs a SQL safety check on new migrations. The intentional 097 replacement is accepted only when its executable SQL is `SELECT 1;`.
- New migrations must not delete, truncate, drop, or hide existing business rows. Data cleanup must not be placed in normal migration order.

## Optional demo cleanup

`scripts/cleanup-demo-data.cjs` is an explicit, opt-in administrative operation, not a deployment step. It must require a company code, default to a dry run, print every target row, verify that all company documents are known demo-seed records, and complete a database backup before any mutation. A missing or unverified deployment variable is not a reason to guess a company or storage target.

The current script only deactivates provenance-tagged demo master records (customers, vendors, warehouses, employees, and price lists). It deliberately preserves numbered documents, posted journals, payroll, stock-ledger rows, and balances; cleaning those requires their supported reversal/posting workflows. It is not a general rollback for the historical 097 migration.
