CREATE TABLE IF NOT EXISTS erp_sales_debit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  customer_id UUID NOT NULL REFERENCES erp_customers(id),
  invoice_id UUID REFERENCES erp_customer_invoices(id),
  debit_note_no TEXT NOT NULL,
  debit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT NOT NULL,
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','posted','void')),
  journal_id UUID REFERENCES erp_journals(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  updated_by UUID REFERENCES erp_users(id),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(company_id, debit_note_no)
);

CREATE INDEX IF NOT EXISTS erp_sales_debit_notes_invoice_idx
  ON erp_sales_debit_notes(company_id, invoice_id, debit_date DESC);
