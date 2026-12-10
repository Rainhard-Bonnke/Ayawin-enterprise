# Procurement supplier form UAT

1. Sign in as a Procurement Officer or Owner with `procurement.view` and open `/procurement?tab=suppliers` directly.
2. Confirm the Suppliers tab is selected and the supplier list loads.
3. Choose **New Supplier**. Confirm payment terms load and the dialog has no opening-balance field.
4. Submit an invalid KRA PIN and confirm validation blocks the request.
5. Enter a valid KRA PIN, phone, email, and credit limit; select a payment term and save.
6. Confirm the supplier appears in the list and its terms display. Confirm the saved API record has the chosen `payment_terms_id`.
7. Edit the supplier and confirm the selected payment term is retained.

## Purchase orders

1. Open `/procurement?tab=purchase-orders` directly and confirm the purchase-order view is selected.
2. Search by PO number or supplier, filter by status, and change the sort order. Confirm search and filter state are reflected in the URL and the rows update.
3. Confirm the page count and next/previous controls match the filtered results.
4. Confirm a Draft PO offers approval and that Receive stays disabled until the PO is Sent or Approved.
5. Approve an eligible draft using the confirmation dialog, then open an eligible PO for receiving and confirm its receipt workflow opens with the expected lines.
6. Open `/procurement?tab=receipts` directly and confirm Goods Receipts is selected, the receipt history displays its empty state when there are no posted receipts, and the supplier summary does not remain in a loading state.
7. Open an eligible sent or approved PO, choose **Receive**, edit a line's quantity and inspection status, and confirm batch/expiry requirements are shown where tracking is enabled. Cancel and confirm no goods receipt is posted.
