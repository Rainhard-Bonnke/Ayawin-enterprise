ALTER TABLE erp_fixed_assets
  ADD COLUMN IF NOT EXISTS acquisition_approval_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS disposal_approval_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS pending_disposal JSONB,
  ADD COLUMN IF NOT EXISTS disposal_details JSONB;

ALTER TABLE erp_fixed_assets
  DROP CONSTRAINT IF EXISTS erp_fixed_assets_acquisition_approval_status_check,
  ADD CONSTRAINT erp_fixed_assets_acquisition_approval_status_check
    CHECK (acquisition_approval_status IN ('pending', 'approved', 'rejected')),
  DROP CONSTRAINT IF EXISTS erp_fixed_assets_disposal_approval_status_check,
  ADD CONSTRAINT erp_fixed_assets_disposal_approval_status_check
    CHECK (disposal_approval_status IN ('none', 'pending', 'approved', 'rejected'));

CREATE INDEX IF NOT EXISTS erp_fixed_assets_pending_approval_idx
  ON erp_fixed_assets (company_id, acquisition_approval_status, disposal_approval_status)
  WHERE is_deleted = FALSE;
