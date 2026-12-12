CREATE TABLE IF NOT EXISTS erp_sales_target_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  target_id UUID NOT NULL REFERENCES erp_sales_targets(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK(version > 0),
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','excel','api')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,target_id,version)
);

ALTER TABLE erp_sales_targets
  ADD COLUMN IF NOT EXISTS scope_type TEXT NOT NULL DEFAULT 'rep',
  ADD COLUMN IF NOT EXISTS scope_id UUID,
  ADD COLUMN IF NOT EXISTS measure_type TEXT NOT NULL DEFAULT 'value',
  ADD COLUMN IF NOT EXISTS target_quantity NUMERIC(18,4),
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual';

ALTER TABLE erp_sales_commission_statements
  ADD COLUMN IF NOT EXISTS approved_status TEXT,
  ADD COLUMN IF NOT EXISTS clawback_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payroll_run_id UUID REFERENCES erp_payroll_runs(id);

CREATE INDEX IF NOT EXISTS erp_sales_commission_statements_period_idx
  ON erp_sales_commission_statements(company_id,period_start,period_end,status);
