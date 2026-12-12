CREATE TABLE IF NOT EXISTS erp_receivable_collectors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  customer_id UUID NOT NULL REFERENCES erp_customers(id),
  collector_id UUID NOT NULL REFERENCES erp_users(id),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,customer_id,collector_id)
);

CREATE TABLE IF NOT EXISTS erp_dunning_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  customer_id UUID REFERENCES erp_customers(id),
  name TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK(frequency IN ('daily','weekly','monthly')),
  overdue_from_days INTEGER NOT NULL DEFAULT 1 CHECK(overdue_from_days >= 0),
  channel TEXT NOT NULL CHECK(channel IN ('email','sms','both')),
  template_subject TEXT,
  template_body TEXT NOT NULL,
  opt_out_respected BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  next_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,name)
);

CREATE TABLE IF NOT EXISTS erp_credit_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  customer_id UUID NOT NULL REFERENCES erp_customers(id),
  reviewed_limit NUMERIC(18,2) NOT NULL CHECK(reviewed_limit >= 0),
  previous_limit NUMERIC(18,2) NOT NULL DEFAULT 0,
  decision TEXT NOT NULL CHECK(decision IN ('approved','rejected','hold')),
  reason TEXT,
  reviewed_by UUID REFERENCES erp_users(id),
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id,customer_id,reviewed_at)
);

ALTER TABLE erp_customers
  ADD COLUMN IF NOT EXISTS credit_hold_reason TEXT,
  ADD COLUMN IF NOT EXISTS credit_hold_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS credit_hold_by UUID REFERENCES erp_users(id);
