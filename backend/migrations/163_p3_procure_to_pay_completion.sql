ALTER TABLE erp_vendors
  ADD COLUMN IF NOT EXISTS onboarding_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (onboarding_status IN ('draft','pending_approval','approved','rejected','blacklisted')),
  ADD COLUMN IF NOT EXISTS compliance_certificate_no TEXT,
  ADD COLUMN IF NOT EXISTS compliance_certificate_expiry DATE,
  ADD COLUMN IF NOT EXISTS withholding_tax_category TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_name TEXT,
  ADD COLUMN IF NOT EXISTS bank_account_no TEXT,
  ADD COLUMN IF NOT EXISTS bank_branch TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS rejected_reason TEXT;

ALTER TABLE erp_purchase_requisitions
  ADD COLUMN IF NOT EXISTS budget_status TEXT NOT NULL DEFAULT 'not_checked'
    CHECK (budget_status IN ('not_checked','within_budget','warning','blocked')),
  ADD COLUMN IF NOT EXISTS budget_check_reason TEXT,
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'manual'
    CHECK (source_type IN ('manual','reorder','material_requisition')),
  ADD COLUMN IF NOT EXISTS source_id UUID;

ALTER TABLE erp_rfq_headers
  ADD COLUMN IF NOT EXISTS response_link TEXT,
  ADD COLUMN IF NOT EXISTS minimum_quotes INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS exception_reason TEXT;

ALTER TABLE erp_rfq_participants
  ADD COLUMN IF NOT EXISTS response_link TEXT,
  ADD COLUMN IF NOT EXISTS invited_by UUID REFERENCES erp_users(id);

ALTER TABLE erp_rfq_quotes
  ADD COLUMN IF NOT EXISTS lead_time_days INTEGER CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  ADD COLUMN IF NOT EXISTS payment_terms TEXT,
  ADD COLUMN IF NOT EXISTS weighted_score NUMERIC(9,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS minimum_quote_exception_reason TEXT;

ALTER TABLE erp_purchase_orders
  ADD COLUMN IF NOT EXISTS supplier_acknowledged_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS contract_id UUID;

CREATE TABLE IF NOT EXISTS erp_purchase_order_amendments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  purchase_order_id UUID NOT NULL REFERENCES erp_purchase_orders(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL CHECK(version_no > 0),
  snapshot JSONB NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_approval'
    CHECK(status IN ('pending_approval','approved','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,purchase_order_id,version_no)
);

ALTER TABLE erp_purchase_order_amendments
  ADD COLUMN IF NOT EXISTS approval_request_id TEXT;

ALTER TABLE erp_goods_receipts
  ADD COLUMN IF NOT EXISTS discrepancy_status TEXT NOT NULL DEFAULT 'none'
    CHECK(discrepancy_status IN ('none','pending','resolved','rejected'));

ALTER TABLE erp_cost_allocations
  ADD COLUMN IF NOT EXISTS allocation_id UUID,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES erp_users(id);

CREATE INDEX IF NOT EXISTS erp_vendors_onboarding_idx
  ON erp_vendors(company_id,onboarding_status,is_deleted);
CREATE INDEX IF NOT EXISTS erp_purchase_requisitions_budget_idx
  ON erp_purchase_requisitions(company_id,budget_status,status);
CREATE INDEX IF NOT EXISTS erp_rfq_quotes_score_idx
  ON erp_rfq_quotes(company_id,rfq_id,weighted_score DESC);
CREATE INDEX IF NOT EXISTS erp_purchase_order_amendments_status_idx
  ON erp_purchase_order_amendments(company_id,purchase_order_id,status);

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
