# Phase 1 navigation UAT

1. Apply the numbered Phase 1 navigation migrations and sign in as an Owner. Confirm all six modules appear in the sidebar and Multi-currency is under Finance.
2. Open `/multi-currency` directly as Finance Manager and confirm the page loads without a redirect or 403.
3. Open Sales and confirm Customers are under CRM; Invoicing, Sales Returns, and Delivery Management are separate Sales workspaces. Confirm Deliveries, Fleet, Driver Stock, Pick Lists, Dispatch, and Route Closures are under Delivery Management.
4. Confirm Accounts Receivable has one canonical Finance entry and a Sales cross-link.
5. Open `/sales/pricing`, `/sales-targets`, `/procurement/rfq`, and `/hr/recruitment`; confirm each renders its implemented workspace or its explicit planned placeholder, with no blank page.
6. Open `/sales/crm/leads` directly as a Sales Representative, then use Back and Forward to confirm the nested route remains addressable.
7. Sign in as Auditor. Confirm read-only navigation is available and actions remain unavailable in the underlying pages.
8. Sign in as an Employee without sales or finance permissions. Open `/multi-currency` directly and confirm the no-access page names the required permission.
9. Use Ctrl+K, search for an authorized workspace, open it, and use browser Back and Forward.
10. Open `/hr?tab=attendance` and `/hr?tab=leave`, then use Back and Forward to confirm the selected tab follows the URL. Open `/leave-attendance` and confirm it redirects to `/hr?tab=leave`.

11. Confirm each registry sub-module exposes the document types mapped from Attachment 2, the authoritative document catalogue.
