# Procurement supplier maintenance

The Procurement supplier dialog validates supplier names, KRA PINs, optional Kenyan phone numbers, email addresses, and exact-cent credit limits with the shared RHF/Zod form. Payment terms are selected from the tenant's payment-term records and saved as `payment_terms_id`. Opening balances are intentionally not editable in this setup form; balances come from posted accounting activity.

The payment-term lookup is available to authenticated users with either `master_data.view` or `procurement.view`. Supplier reads and writes use the existing tenant-scoped Master Data API, audit logging, and authorization checks. Supplier create, update, and delete operations use TanStack Query mutation hooks and invalidate the supplier list.

The supplier directory is rendered by `src/features/procurement/components/SupplierDirectory.tsx`. It keeps loading and empty states, displays the resolved payment-term name, and delegates create, edit, and delete actions to the page workflow.

The supplier health summary is rendered by `src/features/procurement/components/SupplierHealthSummary.tsx`. It displays up to three filtered suppliers, their credit score, payment terms, limits, balances, and loading/empty state. The Procurement page is 580 lines and remains above the 400-line target.

The purchase-order workspace is rendered by `src/features/procurement/components/PurchaseOrdersTable.tsx`. It owns the URL-backed search/status/sort controls, paginated table, and approval/receipt action controls; workflow mutations remain in the Procurement page and are passed as callbacks.

Goods receipt history is rendered by `src/features/procurement/components/GoodsReceiptsTable.tsx`, with a clear empty state until a receipt is posted. Receiving and posting remain controlled by the purchase-order workflow.

The receive-lines dialog is rendered by `src/features/procurement/components/GoodsReceiptDialog.tsx`. It edits quantities, inspection, batch, expiry, receipt date, and notes through callbacks. Quantity bounds, lot/expiry requirements, inspection-reason requirements, and the posting mutation stay in the Procurement page.

## Verification

- Unit: `npm run test:frontend -- --run src/features/procurement/hooks/supplierForm.test.ts`
- Browser: `npx playwright test e2e/procurement-supplier-form.spec.ts`
- Permission regression: `node --test backend/test/phase1-navigation-permissions.test.js`
- Supplier health summary: `src/features/procurement/components/SupplierHealthSummary.test.tsx`

The browser journey uses an API mock to verify form behavior and payload mapping. It does not establish that the production API or database migration path ran successfully.
