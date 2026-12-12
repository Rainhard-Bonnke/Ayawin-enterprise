ALTER TABLE erp_price_lists
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS parent_price_list_id UUID REFERENCES erp_price_lists(id);

CREATE TABLE IF NOT EXISTS erp_price_list_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  price_list_id UUID NOT NULL REFERENCES erp_price_lists(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK(version > 0),
  effective_from DATE NOT NULL,
  effective_to DATE,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,price_list_id,version)
);

ALTER TABLE erp_sales_promotions
  ADD COLUMN IF NOT EXISTS branch_id UUID,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS usage_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS erp_sales_promotions_effective_idx
  ON erp_sales_promotions(company_id,status,effective_from,effective_to);
