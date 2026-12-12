# P7 UAT and Cutover

## UAT

- Run role scripts for Owner, Sales Representative, Cashier, Sales Manager, Storekeeper, Procurement Officer, Accountant, Finance Manager, HR Officer, Employee and Auditor.
- Record every sign-off with module, role, signer, evidence and exceptions.
- One month-end parallel run must reconcile:
  - stock and stock valuation;
  - receivables and supplier balances;
  - VAT and withholding tax;
  - payroll and statutory files;
  - branch trial balance and consolidated trial balance.

## Cutover

1. Approve the freeze date and opening-balance import.
2. Count and freeze physical stock.
3. Confirm customer and supplier balances.
4. Reconcile VAT, withholding, payroll and bank balances.
5. Deploy to production with migrations and readiness checks.
6. Switch KRA and Safaricom credentials only after certification.
7. Activate the on-call owner and rollback criteria.

## Rollback criteria

- Migration or restore validation fails.
- Trial balance or branch consolidation is not balanced.
- Stock valuation differs from the inventory GL.
- Provider credentials fail in a controlled staging switch.
- Any signed UAT critical exception remains unresolved.

## Migration 097 audit

Audit every environment that ran migration `097_remove_demo_fixture_data.sql`:

- environment name;
- date and owner;
- backup ID;
- cleanup target counts;
- post-cleanup reconciliation;
- exception and rollback result.
