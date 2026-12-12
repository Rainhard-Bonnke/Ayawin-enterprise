ALTER TABLE erp_sales_orders
  ADD COLUMN IF NOT EXISTS version_no INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS cancel_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES erp_users(id);

CREATE TABLE IF NOT EXISTS erp_sales_order_amendments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  sales_order_id UUID NOT NULL REFERENCES erp_sales_orders(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL CHECK (version_no > 0),
  reason TEXT NOT NULL,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id, sales_order_id, version_no)
);

CREATE TABLE IF NOT EXISTS erp_sales_backorders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  sales_order_id UUID NOT NULL REFERENCES erp_sales_orders(id) ON DELETE CASCADE,
  sales_order_line_id UUID NOT NULL REFERENCES erp_sales_order_lines(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES erp_items(id),
  quantity NUMERIC(18,4) NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fulfilled','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fulfilled_at TIMESTAMPTZ,
  UNIQUE(company_id, sales_order_line_id)
);
