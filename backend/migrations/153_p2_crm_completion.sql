ALTER TABLE erp_crm_complaints
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE erp_crm_activities
  ADD COLUMN IF NOT EXISTS reminder_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS erp_quotation_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  quotation_id UUID NOT NULL REFERENCES erp_quotations(id) ON DELETE CASCADE,
  revision_no INTEGER NOT NULL CHECK (revision_no > 0),
  subtotal NUMERIC(18,4) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  total_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id, quotation_id, revision_no)
);

CREATE INDEX IF NOT EXISTS erp_quotation_revisions_quotation_idx
  ON erp_quotation_revisions(company_id, quotation_id, revision_no DESC);

CREATE TABLE IF NOT EXISTS erp_customer_visit_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  visit_no TEXT NOT NULL,
  customer_id UUID REFERENCES erp_customers(id),
  lead_id UUID REFERENCES erp_leads(id),
  opportunity_id UUID REFERENCES erp_opportunities(id),
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  visited_by UUID REFERENCES erp_users(id),
  purpose TEXT NOT NULL,
  notes TEXT,
  outcome TEXT,
  next_action_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES erp_users(id),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(company_id, visit_no)
);
