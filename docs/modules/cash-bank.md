# Cash and Bank

The Cash & Bank page manages cash or bank ledger accounts, bank reconciliations, and the posted-journal cash book. The cash book filter controls, opening balance, journal rows, and loading/error/empty states are rendered by `src/features/cash-bank/components/CashBookPanel.tsx`. Query ownership and date/account filter state remain on the page and are URL-independent view controls.

## Verification

- Cash book filter callbacks, empty state, query error, and loading state: `src/features/cash-bank/components/CashBookPanel.test.tsx`
- Reconciliation form import and idempotent submit journey: `e2e/bank-reconciliation-form.spec.ts`

## UAT

1. Sign in as an authorized Finance Manager and open Cash & Bank.
2. Set a valid date range and choose all accounts; confirm only posted cash/bank ledger journals appear.
3. Choose one account and confirm its opening balance and running balances use that account's currency.
4. Reverse the date range and confirm the validation error is shown and no invalid request is submitted.
5. Import a statement, reconcile matched lines, and confirm submission uses an idempotency key.
