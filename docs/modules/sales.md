# Sales

Sales Orders are listed at `/sales`; list filters and the selected Sales tab are URL-backed. The orders register is implemented in `src/features/sales/components/SalesOrdersRegister.tsx`. It presents search, status and sort filters, export, pagination, row selection, and workflow actions. The page retains query data, detail lookup, confirmation/picking/invoicing, cancellation, export behavior, and permission checks.

The POS route at `/pos` keeps catalog search and sale orchestration in `src/features/pos/page.tsx`; customer, cart quantity/removal, payment selection, totals, amount received, and checkout permission UI are rendered by `src/features/pos/components/PosCheckoutPanel.tsx`. This extraction preserves the sale workflow and leaves the page at 376 lines. Component behavior is covered by `PosCheckoutPanel.test.tsx` and the existing `e2e/pos-checkout.spec.ts` journey.

The Credit & Pipeline tab uses `src/features/sales/components/SalesAnalyticsPanel.tsx` for order status, invoice exposure, and weighted pipeline summaries. The panel has explicit loading, retryable error, and empty analytics states. The Sales page remains above the 400-line target (811 lines); order creation and detail/pick workflows still need decomposition.

## Verification

- Register component tests: `src/features/sales/components/SalesOrdersRegister.test.tsx`
- Analytics panel states and data display: `src/features/sales/components/SalesAnalyticsPanel.test.tsx`
- Sales workflow browser coverage: existing Sales and POS journeys under `e2e/`

## UAT

1. Open `/sales?tab=orders`, search, filter status, sort and paginate; verify browser navigation preserves state.
2. Open an order and inspect its details. Confirm available actions match the user's permissions and order status.
3. Confirm loading and empty states, export the filtered register, and verify cancellation asks for confirmation.
