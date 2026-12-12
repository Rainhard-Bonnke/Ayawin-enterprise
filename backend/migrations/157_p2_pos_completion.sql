CREATE TABLE IF NOT EXISTS erp_pos_tenders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  receipt_id UUID REFERENCES erp_customer_receipts(id) ON DELETE CASCADE,
  sales_order_id UUID REFERENCES erp_sales_orders(id),
  payment_method TEXT NOT NULL CHECK(payment_method IN ('cash','mpesa','card','on_account')),
  amount NUMERIC(18,2) NOT NULL CHECK(amount >= 0),
  reference_no TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','failed','refunded')),
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,idempotency_key)
);

CREATE TABLE IF NOT EXISTS erp_pos_till_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  till_session_id UUID NOT NULL REFERENCES erp_pos_till_sessions(id),
  movement_type TEXT NOT NULL CHECK(movement_type IN ('sale','refund','cash_drop','paid_in','paid_out','till_count','shift_handover')),
  amount NUMERIC(18,2) NOT NULL CHECK(amount >= 0),
  reference_no TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_pos_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  till_session_id UUID REFERENCES erp_pos_till_sessions(id),
  report_type TEXT NOT NULL CHECK(report_type IN ('x','z','till_count','shift_handover')),
  report_no TEXT NOT NULL,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  variance_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,report_no)
);

ALTER TABLE erp_pos_offline_queue
  ADD COLUMN IF NOT EXISTS result_receipt_id UUID,
  ADD COLUMN IF NOT EXISTS result_invoice_id UUID,
  ADD COLUMN IF NOT EXISTS fiscalisation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(fiscalisation_status IN ('pending','submitted','accepted','rejected'));
