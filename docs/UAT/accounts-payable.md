# Accounts Payable UAT

## Finance Manager

1. Sign in as Finance Manager and open **Finance and Accounting → Accounts Payable**.
2. Confirm supplier bills and payment registers load; refresh the page and confirm the list reloads.
3. Select **New supplier bill**, choose a supplier, enter supplier invoice and due dates, add an account-coded bill line, and save a draft.
4. Confirm the bill appears in the register and the create request carries an `Idempotency-Key`.
5. Select **Record payment**, choose a supplier with an outstanding posted bill and a bank account, allocate a positive amount up to the open balance, and enter a bank reference.
6. Submit the draft. Confirm it appears in the register and the create request carries an `Idempotency-Key`.
7. Post the draft and confirm the payment shows its linked journal after refresh.
8. Verify the payment register shows payment number, supplier, date, reference,
   status, and amount. Confirm a user without `finance.ap.approve` has no Post
   action, and verify loading and empty register states.
9. As a user with `tax.edit`, save a supplier's residency with an evidence
   reference; confirm the updated residency is reflected without a manual reload.

## Accountant / AP creator

1. Sign in as Accountant, open Accounts Payable, and create a supplier bill or payment draft.
2. Confirm draft creation is available and posting controls are hidden without `finance.ap.approve`.

## Auditor / AP viewer

1. Sign in as Auditor and open `/accounts-payable` directly.
2. Confirm the register loads, and New supplier bill, Record payment, and Post controls are absent.
3. Confirm an API request without `finance.ap.view` returns 403.

Automated coverage for payment creation and the view-only page is in
`e2e/accounts-payable-payment-form.spec.ts`.
