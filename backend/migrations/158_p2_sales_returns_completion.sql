CREATE TABLE IF NOT EXISTS erp_sales_goods_return_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  return_id UUID NOT NULL REFERENCES erp_sales_return_authorisations(id) ON DELETE CASCADE,
  return_note_no TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_by UUID REFERENCES erp_users(id),
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','inspected','restocked','quarantined','scrapped','return_to_supplier')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, return_note_no)
);

ALTER TABLE erp_sales_return_authorisations
  ADD COLUMN IF NOT EXISTS source_credit_note_id UUID REFERENCES erp_customer_credit_notes(id),
  ADD COLUMN IF NOT EXISTS window_policy TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES erp_users(id);

ALTER TABLE erp_sales_return_lines
  ADD COLUMN IF NOT EXISTS received_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS disposition_notes TEXT;

ALTER TABLE erp_sales_refunds
  ADD COLUMN IF NOT EXISTS credit_note_id UUID REFERENCES erp_customer_credit_notes(id),
  ADD COLUMN IF NOT EXISTS reference_no TEXT,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
