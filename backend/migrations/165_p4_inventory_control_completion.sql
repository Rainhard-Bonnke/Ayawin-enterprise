ALTER TABLE erp_items
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS abc_class TEXT NOT NULL DEFAULT 'C'
    CHECK (abc_class IN ('A','B','C')),
  ADD COLUMN IF NOT EXISTS cost_method TEXT NOT NULL DEFAULT 'weighted_average'
    CHECK (cost_method IN ('fifo','lifo','weighted_average','standard')),
  ADD COLUMN IF NOT EXISTS expiry_tracking_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS erp_item_barcodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  item_id UUID NOT NULL REFERENCES erp_items(id) ON DELETE CASCADE,
  barcode TEXT NOT NULL,
  barcode_type TEXT NOT NULL DEFAULT 'ean',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(company_id,item_id,barcode)
);

CREATE TABLE IF NOT EXISTS erp_item_uom_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  item_id UUID NOT NULL REFERENCES erp_items(id) ON DELETE CASCADE,
  from_uom_id UUID NOT NULL REFERENCES erp_uom(id),
  to_uom_id UUID NOT NULL REFERENCES erp_uom(id),
  factor NUMERIC(18,6) NOT NULL CHECK(factor > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,item_id,from_uom_id,to_uom_id)
);

CREATE TABLE IF NOT EXISTS erp_item_warehouse_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  item_id UUID NOT NULL REFERENCES erp_items(id) ON DELETE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES erp_warehouses(id) ON DELETE CASCADE,
  minimum_stock NUMERIC(18,4) NOT NULL DEFAULT 0,
  maximum_stock NUMERIC(18,4),
  reorder_point NUMERIC(18,4) NOT NULL DEFAULT 0,
  preferred_vendor_id UUID REFERENCES erp_vendors(id),
  supplier_lead_time_days INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,item_id,warehouse_id)
);

CREATE TABLE IF NOT EXISTS erp_stocktake_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  plan_no TEXT NOT NULL,
  warehouse_id UUID NOT NULL REFERENCES erp_warehouses(id),
  plan_type TEXT NOT NULL CHECK(plan_type IN ('full','cycle','spot')),
  abc_class TEXT CHECK(abc_class IN ('A','B','C')),
  freeze_option BOOLEAN NOT NULL DEFAULT FALSE,
  planned_date DATE,
  assigned_counter_id UUID REFERENCES erp_users(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','counting','submitted','posted','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id,plan_no)
);

CREATE TABLE IF NOT EXISTS erp_expiry_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  lot_id UUID NOT NULL REFERENCES erp_inventory_lots(id),
  action_type TEXT NOT NULL CHECK(action_type IN ('promotion','supplier_return','write_off')),
  quantity NUMERIC(18,4) NOT NULL CHECK(quantity > 0),
  promotion_discount_percent NUMERIC(7,4),
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending_approval','approved','posted','cancelled')),
  journal_id UUID REFERENCES erp_journals(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_inventory_cost_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  adjustment_no TEXT NOT NULL,
  warehouse_id UUID NOT NULL REFERENCES erp_warehouses(id),
  item_id UUID NOT NULL REFERENCES erp_items(id),
  old_unit_cost NUMERIC(18,4) NOT NULL,
  new_unit_cost NUMERIC(18,4) NOT NULL CHECK(new_unit_cost >= 0),
  quantity NUMERIC(18,4) NOT NULL CHECK(quantity >= 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK(status IN ('pending_approval','approved','rejected','posted','cancelled')),
  journal_id UUID REFERENCES erp_journals(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,adjustment_no)
);

CREATE INDEX IF NOT EXISTS erp_item_barcodes_lookup_idx
  ON erp_item_barcodes(company_id,barcode) WHERE is_deleted=FALSE;
CREATE INDEX IF NOT EXISTS erp_item_warehouse_levels_lookup_idx
  ON erp_item_warehouse_levels(company_id,warehouse_id,item_id);
CREATE INDEX IF NOT EXISTS erp_stocktake_plans_schedule_idx
  ON erp_stocktake_plans(company_id,planned_date,status);
CREATE INDEX IF NOT EXISTS erp_expiry_actions_status_idx
  ON erp_expiry_actions(company_id,status,lot_id);

DO $$
DECLARE table_record RECORD;
DECLARE policy_name TEXT;
BEGIN
  FOR table_record IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema='public' AND column_name='company_id' AND table_name LIKE 'erp_%'
    GROUP BY table_name
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_record.table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_record.table_name);
    policy_name := table_record.table_name || '_tenant_company';
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, table_record.table_name);
    EXECUTE format(
      'CREATE POLICY %I ON %I
       USING (company_id::text = current_setting(''app.company_id'', true))
       WITH CHECK (company_id::text = current_setting(''app.company_id'', true))',
      policy_name, table_record.table_name
    );
  END LOOP;
END $$;
