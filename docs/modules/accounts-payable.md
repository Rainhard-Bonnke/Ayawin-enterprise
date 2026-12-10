# Accounts Payable

## Navigation and access

Accounts Payable is listed under Finance and Accounting at `/accounts-payable`.
The registry requires `finance.ap.view` to show the entry. API reads require
`finance.ap.view`; draft creation requires `finance.ap.create`; posting bills
and payments requires `finance.ap.approve`. Migration
`132_accounts_payable_permissions.sql` grants the new AP permissions additively
from existing finance and procurement role grants. Supplier tax residency edits
remain restricted to `tax.edit`.
Saving supplier residency and its evidence uses a TanStack Query mutation and
invalidates the Accounts Payable snapshot after success.

## Workflows

- Create a supplier bill with invoice and due dates, one or more account-coded
  lines, optional goods-receipt matching, tax and withholding selections.
- Review and post draft bills. Posting is handled by the backend Accounts
  Payable service and General Ledger workflow.
- Create a supplier payment draft with supplier, bank account, date, reference,
  and positive allocations to posted bills.
- Review and post payment drafts. Payment creation calls the shared API client,
  which sends an `Idempotency-Key` on money-moving POST requests.
- Search/filter bills, inspect payment registers, and refresh the query-backed
  lists. Successful mutations invalidate the Accounts Payable query.
- The supplier payment register is rendered by
  `src/features/accounts-payable/components/SupplierPaymentsTable.tsx`. It
  preserves approval-gated posting and shows loading and empty states while the
  page retains the posting action and query invalidation.

## Validation and data handling

Bill and payment forms use React Hook Form and Zod schemas in
`src/lib/schemas/payables.ts`. Dates must be real calendar dates, bill due dates
cannot precede bill dates, line quantities allow at most four decimal places,
money is limited to cents, and allocations must be positive and attached to
bill IDs. Supplier tax identifiers are not displayed in the payment component;
residency evidence is handled separately under the Tax permission.

## Verification evidence

- `e2e/accounts-payable-payment-form.spec.ts`: Finance Manager creates an
  idempotent bill and payment draft; AP view-only user deep-links successfully
  and sees no bill/payment creation or posting controls.
- `backend/test/phase1-navigation-permissions.test.js`: AP routes require the
  AP-specific permissions and migration 132 preserves old access additively.
- `src/features/accounts-payable/components/SupplierPaymentsTable.test.tsx`:
  payment display, approval control, loading, and empty states.
- Supplier tax residency mutation and query invalidation:
  `src/features/accounts-payable/hooks/useUpdateSupplierResidency.test.tsx`.
- Full frontend unit suite: 196/196; lint and TypeScript pass. Backend unit suite:
  177/177. A focused Users Playwright journey passes against the dev server;
  the production Playwright web server is blocked by Nitro `EPERM` while
  resolving a path outside the workspace. Backend e2e reported expense claim,
  GL balance rebuild, reorder suggestion, and two payroll failures; the final
  runner summary was lost after the tool session reset.

## UAT steps

1. Sign in as Finance Manager and open `/accounts-payable` from Finance.
2. Create a supplier payment with an outstanding posted bill allocation; verify
   the API sends an idempotency key and the draft appears in the payment list.
3. Sign in as an Auditor with `finance.ap.view`; open the URL directly, verify
   both registers load, and confirm create and post controls are absent.
4. Sign in as an Accountant with `finance.ap.create` but without
   `finance.ap.approve`; verify draft creation is available and posting controls
   are absent.
5. Confirm a user without `finance.ap.view` is denied by the API and route guard.
