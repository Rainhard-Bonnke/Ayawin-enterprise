# Invoices

Invoices are available at `/invoices`. The register filters and sorts the query-backed invoice list, exposes URL-backed search/sort/page state, and opens the selected invoice for its detail workflow. `InvoicesRegister`, `InvoiceCreateDialog`, and `InvoiceDetailDialog` are feature components. The page retains query-driven tax preview, verification requests, posting, receipts, M-Pesa initiation, and email/export callbacks.

## Verification

- Register component tests: `src/features/invoices/components/InvoicesRegister.test.tsx`
- Create dialog component tests: `src/features/invoices/components/InvoiceCreateDialog.test.tsx`
- Detail dialog component tests: `src/features/invoices/components/InvoiceDetailDialog.test.tsx`
- Browser journey: `e2e/invoices-detail.spec.ts`
- Existing invoice journeys and posting scenarios remain in the project frontend and backend suites.

## UAT

1. Open `/invoices`, search by invoice number or customer, change sort, and navigate pages; verify these selections remain in the URL.
2. Open an invoice row and confirm its detail, verification, receipt, and permitted posting actions remain available.
3. Confirm loading and empty states, and verify unauthorized roles cannot see invoice create/post or receipt actions.
