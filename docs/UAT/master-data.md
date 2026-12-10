# Master Data UAT

1. Sign in as an Owner and open Master Data from the sidebar.
2. Open each URL-backed tab: Items, Tax settings, Customers, Suppliers, Warehouses, and Import. Confirm refresh and Back/Forward preserve the selected tab.
3. Search for a product, customer, supplier, and warehouse and confirm the visible list matches the search.
4. In Import, select Customers and upload a CSV containing a quoted name with a comma. Confirm the import count and verify the customer tab refreshes when opened.
5. Upload a CSV with a row missing its required code or name. Confirm the row number appears in the validation message and no import request is sent.
6. Repeat the valid CSV import for Items. Confirm the request reaches the item import API and the item tab is invalidated.
7. In Tax settings, add an effective VAT rate version. Confirm a rate above 100 is rejected without an API request, then save a valid rate and effective date. Confirm the prior rate history remains visible.
8. In Items, create a product with a standard tax group and batch tracking. Confirm numeric values and item settings are saved and the product appears in the list.
9. In Customers and Suppliers, try an invalid KRA PIN and confirm no request is sent. Create each with a valid PIN, optional Kenyan phone, and a two-decimal credit limit; confirm both records appear and tab navigation updates the URL.
10. In Warehouses, try an invalid phone and confirm no request is sent. Create a warehouse with a valid Kenyan phone; confirm optional blank fields are omitted and the new warehouse appears in the list.
