CREATE TABLE IF NOT EXISTS erp_demo_seed_records (
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  table_name TEXT NOT NULL CHECK (table_name IN (
    'erp_customer_invoices',
    'erp_customers',
    'erp_delivery_notes',
    'erp_employees',
    'erp_goods_receipts',
    'erp_journals',
    'erp_leads',
    'erp_opportunities',
    'erp_payroll_runs',
    'erp_price_lists',
    'erp_purchase_orders',
    'erp_purchase_requisitions',
    'erp_quotations',
    'erp_sales_orders',
    'erp_vendors',
    'erp_warehouses'
  )),
  row_id UUID NOT NULL,
  seed_file TEXT NOT NULL,
  seeded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (company_id, table_name, row_id)
);

CREATE INDEX IF NOT EXISTS erp_demo_seed_records_company_idx
  ON erp_demo_seed_records (company_id, table_name);

ALTER TABLE erp_demo_seed_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS erp_demo_seed_records_company_isolation ON erp_demo_seed_records;
CREATE POLICY erp_demo_seed_records_company_isolation
  ON erp_demo_seed_records
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));
