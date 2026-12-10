const SEED_RECORDS_BY_FILE = Object.freeze({
  "004_seed_master_data.sql": Object.freeze([
    { table: "erp_customers", keyColumn: "customer_code", keys: ["C001", "C002", "C003"] },
    { table: "erp_vendors", keyColumn: "vendor_code", keys: ["V001", "V002", "V003"] },
    { table: "erp_warehouses", keyColumn: "code", keys: ["WH-NRB", "WH-MBA", "WH-KSM"] },
    { table: "erp_employees", keyColumn: "employee_code", keys: ["E001", "E002", "E003"] },
    { table: "erp_price_lists", keyColumn: "code", keys: ["RETAIL-2026"] },
  ]),
  "006_seed_finance.sql": Object.freeze([
    { table: "erp_journals", keyColumn: "journal_no", keys: ["JE-2026-0001"], document: true },
  ]),
  "008_seed_procurement_inventory.sql": Object.freeze([
    { table: "erp_purchase_requisitions", keyColumn: "requisition_no", keys: ["PR-2026-0001"], document: true },
    { table: "erp_purchase_orders", keyColumn: "po_number", keys: ["PO-2026-0001"], document: true },
    { table: "erp_goods_receipts", keyColumn: "grn_number", keys: ["GRN-2026-0001"], document: true },
  ]),
  "010_seed_sales_crm.sql": Object.freeze([
    { table: "erp_leads", keyColumn: "lead_no", keys: ["LD-001", "LD-002"], document: true },
    { table: "erp_opportunities", keyColumn: "opportunity_no", keys: ["OPP-001"], document: true },
    { table: "erp_quotations", keyColumn: "quote_no", keys: ["QT-2026-0001"], document: true },
    { table: "erp_sales_orders", keyColumn: "order_no", keys: ["SO-2026-0001"], document: true },
    { table: "erp_delivery_notes", keyColumn: "delivery_no", keys: ["DN-2026-0001"], document: true },
    { table: "erp_customer_invoices", keyColumn: "invoice_no", keys: ["INV-2026-0001"], document: true },
  ]),
  "012_seed_hr_payroll.sql": Object.freeze([
    { table: "erp_payroll_runs", keyColumn: "run_no", keys: ["PR-2026-05"], document: true },
  ]),
});

const DOCUMENT_NUMBER_COLUMNS = Object.freeze([
  "document_no",
  "document_number",
  "invoice_no",
  "receipt_no",
  "journal_no",
  "order_no",
  "quote_no",
  "requisition_no",
  "po_number",
  "grn_number",
  "delivery_no",
  "run_no",
  "credit_note_no",
  "debit_note_no",
  "payment_no",
  "voucher_no",
  "return_no",
  "refund_no",
  "statement_no",
  "transaction_no",
  "reference_no",
]);

const CLEANUP_TARGETS = Object.freeze([
  { table: "erp_customers", keyColumn: "customer_code", keys: ["C001", "C002", "C003"] },
  { table: "erp_vendors", keyColumn: "vendor_code", keys: ["V001", "V002", "V003"] },
  { table: "erp_warehouses", keyColumn: "code", keys: ["WH-NRB", "WH-MBA", "WH-KSM"] },
  { table: "erp_employees", keyColumn: "employee_code", keys: ["E001", "E002", "E003"] },
  { table: "erp_price_lists", keyColumn: "code", keys: ["RETAIL-2026"] },
]);

function newlyInsertedSeedRows(previousIds, currentRows) {
  const existing = new Set(previousIds);
  return currentRows.filter((row) => !existing.has(row.id));
}

module.exports = {
  CLEANUP_TARGETS,
  DOCUMENT_NUMBER_COLUMNS,
  SEED_RECORDS_BY_FILE,
  newlyInsertedSeedRows,
};
