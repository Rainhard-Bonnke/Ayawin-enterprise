# Invoices UAT

1. Open `/invoices`; search, sort, and paginate, then verify the URL preserves the current list state.
2. Create an invoice with a customer, date range, and item lines; confirm tax preview updates and creation waits for customer/product setup and tax readiness.
3. Open an invoice and confirm the detail, tax/eTIMS information, hash verification, receipt, M-Pesa request, and permission-gated posting actions are available.
4. Confirm loading and empty register states and verify a read-only user cannot create or post invoices or create receipts.
