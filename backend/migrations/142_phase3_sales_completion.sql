-- Phase 3 Sales completion: additive persistence for screens and acceptance workflows.

ALTER TABLE erp_sales_targets
  ADD COLUMN IF NOT EXISTS scope_type TEXT NOT NULL DEFAULT 'rep',
  ADD COLUMN IF NOT EXISTS scope_id UUID,
  ADD COLUMN IF NOT EXISTS measure_type TEXT NOT NULL DEFAULT 'value',
  ADD COLUMN IF NOT EXISTS target_quantity NUMERIC(18,4),
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_target_id UUID;

CREATE TABLE IF NOT EXISTS erp_sales_commission_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  plan_id UUID NOT NULL REFERENCES erp_sales_commission_plans(id) ON DELETE CASCADE,
  threshold_amount NUMERIC(18,2) NOT NULL CHECK (threshold_amount >= 0),
  rate_percent NUMERIC(7,4) NOT NULL CHECK (rate_percent >= 0 AND rate_percent <= 100),
  accelerator_percent NUMERIC(7,4) NOT NULL DEFAULT 0,
  clawback_percent NUMERIC(7,4) NOT NULL DEFAULT 0,
  effective_from DATE,
  effective_to DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(plan_id, threshold_amount)
);

CREATE TABLE IF NOT EXISTS erp_sales_commission_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  sales_rep_id UUID NOT NULL REFERENCES erp_users(id),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  gross_commission NUMERIC(18,2) NOT NULL DEFAULT 0,
  clawbacks NUMERIC(18,2) NOT NULL DEFAULT 0,
  net_commission NUMERIC(18,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('draft','approved','payroll')) DEFAULT 'draft',
  payroll_input_id UUID,
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, sales_rep_id, period_start, period_end)
);

CREATE TABLE IF NOT EXISTS erp_sales_promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('percentage','amount','buy_x_get_y','bundle','volume_tier')),
  value NUMERIC(18,4) NOT NULL DEFAULT 0,
  customer_group TEXT,
  branch_id UUID,
  effective_from DATE NOT NULL,
  effective_to DATE,
  usage_limit INTEGER,
  status TEXT NOT NULL CHECK(status IN ('draft','pending','approved','expired','cancelled')) DEFAULT 'draft',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, code)
);

CREATE TABLE IF NOT EXISTS erp_sales_promotion_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  promotion_id UUID NOT NULL REFERENCES erp_sales_promotions(id),
  document_type TEXT NOT NULL,
  document_id UUID NOT NULL,
  customer_id UUID,
  discount_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  free_issue_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_sales_return_authorisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  return_no TEXT NOT NULL,
  source_invoice_id UUID,
  customer_id UUID,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('draft','pending','approved','rejected','received','inspected','credited','cancelled')) DEFAULT 'draft',
  window_valid_until DATE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID,
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, return_no)
);

CREATE TABLE IF NOT EXISTS erp_sales_return_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  return_id UUID NOT NULL REFERENCES erp_sales_return_authorisations(id) ON DELETE CASCADE,
  item_id UUID NOT NULL,
  quantity NUMERIC(18,4) NOT NULL CHECK(quantity > 0),
  disposition TEXT CHECK(disposition IN ('restock','quarantine','scrap','return_to_supplier')),
  inspected_quantity NUMERIC(18,4) NOT NULL DEFAULT 0,
  credit_note_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_sales_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  return_id UUID NOT NULL REFERENCES erp_sales_return_authorisations(id),
  method TEXT NOT NULL CHECK(method IN ('cash','mpesa_b2c','offset')),
  amount NUMERIC(18,2) NOT NULL CHECK(amount > 0),
  status TEXT NOT NULL CHECK(status IN ('draft','pending_approval','approved','paid','cancelled')) DEFAULT 'draft',
  approval_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_crm_complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  complaint_no TEXT NOT NULL,
  customer_id UUID,
  subject TEXT NOT NULL,
  description TEXT,
  owner_id UUID,
  sla_due_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK(status IN ('open','investigating','resolved','closed')) DEFAULT 'open',
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, complaint_no)
);

CREATE TABLE IF NOT EXISTS erp_customer_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  tier TEXT,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, code)
);

CREATE TABLE IF NOT EXISTS erp_receivable_promises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  customer_id UUID NOT NULL,
  promise_date DATE NOT NULL,
  amount NUMERIC(18,2) NOT NULL CHECK(amount >= 0),
  collector_id UUID,
  notes TEXT,
  status TEXT NOT NULL CHECK(status IN ('open','kept','broken','cancelled')) DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_dunning_preferences (
  customer_id UUID PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  email_opt_out BOOLEAN NOT NULL DEFAULT FALSE,
  sms_opt_out BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_pos_offline_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  idempotency_key TEXT NOT NULL,
  payload JSONB NOT NULL,
  sync_status TEXT NOT NULL CHECK(sync_status IN ('pending','syncing','synced','failed','pending_fiscalisation')) DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at TIMESTAMPTZ,
  UNIQUE(company_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS erp_sales_promotions_active_idx ON erp_sales_promotions(company_id, status, effective_from, effective_to);
CREATE INDEX IF NOT EXISTS erp_sales_return_authorisations_company_status_idx ON erp_sales_return_authorisations(company_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS erp_crm_complaints_sla_idx ON erp_crm_complaints(company_id, status, sla_due_at);
CREATE INDEX IF NOT EXISTS erp_pos_offline_queue_status_idx ON erp_pos_offline_queue(company_id, sync_status, created_at);
