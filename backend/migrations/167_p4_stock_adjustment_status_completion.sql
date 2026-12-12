ALTER TABLE erp_stock_adjustments DROP CONSTRAINT IF EXISTS erp_stock_adjustments_status_check;
ALTER TABLE erp_stock_adjustments
  ADD CONSTRAINT erp_stock_adjustments_status_check
  CHECK(status IN ('draft','submitted','approved','rejected','posted','cancelled'));
