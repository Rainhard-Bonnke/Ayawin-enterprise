ALTER TABLE erp_delivery_notes
  ADD COLUMN IF NOT EXISTS otp_code TEXT,
  ADD COLUMN IF NOT EXISTS recipient_name TEXT,
  ADD COLUMN IF NOT EXISTS gps_latitude NUMERIC(10,7),
  ADD COLUMN IF NOT EXISTS gps_longitude NUMERIC(10,7),
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS failed_reason TEXT,
  ADD COLUMN IF NOT EXISTS redelivery_of UUID REFERENCES erp_delivery_notes(id),
  ADD COLUMN IF NOT EXISTS dispatch_status TEXT NOT NULL DEFAULT 'draft'
    CHECK(dispatch_status IN ('draft','planned','dispatched','in_transit','delivered','failed','redelivery'));

CREATE TABLE IF NOT EXISTS erp_delivery_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  dispatch_no TEXT NOT NULL,
  delivery_note_id UUID NOT NULL REFERENCES erp_delivery_notes(id),
  vehicle_warehouse_id UUID REFERENCES erp_warehouses(id),
  driver_user_id UUID REFERENCES erp_users(id),
  route_code TEXT,
  dispatch_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','dispatched','in_transit','delivered','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id, dispatch_no)
);

CREATE TABLE IF NOT EXISTS erp_delivery_load_sheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  load_no TEXT NOT NULL,
  delivery_note_id UUID NOT NULL REFERENCES erp_delivery_notes(id),
  vehicle_warehouse_id UUID REFERENCES erp_warehouses(id),
  driver_user_id UUID REFERENCES erp_users(id),
  route_code TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','loaded','dispatched','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id, load_no)
);

CREATE TABLE IF NOT EXISTS erp_delivery_load_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  load_sheet_id UUID NOT NULL REFERENCES erp_delivery_load_sheets(id) ON DELETE CASCADE,
  delivery_line_id UUID REFERENCES erp_delivery_note_lines(id),
  item_id UUID NOT NULL REFERENCES erp_items(id),
  quantity NUMERIC(18,4) NOT NULL CHECK(quantity > 0),
  lot_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(load_sheet_id, delivery_line_id)
);

CREATE INDEX IF NOT EXISTS erp_delivery_dispatches_route_idx
  ON erp_delivery_dispatches(company_id, route_code, dispatch_at DESC);

ALTER TABLE erp_sales_pick_list_lines
  ADD COLUMN IF NOT EXISTS lot_id UUID REFERENCES erp_inventory_lots(id);
