# Sales UAT

1. Open `/sales?tab=orders`, search by order or customer, filter status, change sort, and paginate. Confirm browser Back restores URL-backed state.
2. Open an order row and verify order details load.
3. Confirm a user with `sales.order.approve` can confirm drafts, delivery users can prepare picks, and invoice creators can create an invoice from a delivered order.
4. Verify cancellation prompts for confirmation, the filtered register exports, and loading/empty states are understandable.
