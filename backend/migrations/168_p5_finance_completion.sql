ALTER TABLE erp_companies
  ADD COLUMN IF NOT EXISTS financial_reporting_framework TEXT NOT NULL DEFAULT 'IFRS_FOR_SMES'
    CHECK (financial_reporting_framework IN ('IFRS_FOR_SMES','FULL_IFRS')),
  ADD COLUMN IF NOT EXISTS excise_duty_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS erp_recurring_journals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  name TEXT NOT NULL,
  cron_expression TEXT NOT NULL,
  journal_template JSONB NOT NULL DEFAULT '{}'::jsonb,
  auto_reverse BOOLEAN NOT NULL DEFAULT FALSE,
  next_run_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','pending_approval','approved','active','paused','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_posting_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  event_code TEXT NOT NULL,
  debit_account_id UUID REFERENCES erp_chart_of_accounts(id),
  credit_account_id UUID REFERENCES erp_chart_of_accounts(id),
  branch_dimension BOOLEAN NOT NULL DEFAULT TRUE,
  cost_centre_dimension BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','inactive','pending_approval')),
  rule_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,event_code,rule_version)
);

CREATE TABLE IF NOT EXISTS erp_cheque_register (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  bank_account_id UUID REFERENCES erp_chart_of_accounts(id),
  cheque_no TEXT NOT NULL,
  cheque_date DATE NOT NULL,
  post_dated_date DATE,
  counterparty_type TEXT NOT NULL CHECK(counterparty_type IN ('issued','received')),
  counterparty_name TEXT,
  amount NUMERIC(18,4) NOT NULL CHECK(amount >= 0),
  status TEXT NOT NULL DEFAULT 'issued'
    CHECK(status IN ('issued','received','cleared','bounced','cancelled','post_dated')),
  journal_id UUID REFERENCES erp_journals(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,bank_account_id,cheque_no)
);

CREATE TABLE IF NOT EXISTS erp_bank_statement_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  bank_account_id UUID REFERENCES erp_chart_of_accounts(id),
  filename TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'CSV',
  import_status TEXT NOT NULL DEFAULT 'imported'
    CHECK(import_status IN ('imported','matched','partial','failed')),
  opening_balance NUMERIC(18,4),
  closing_balance NUMERIC(18,4),
  row_count INTEGER NOT NULL DEFAULT 0,
  matched_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_budget_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  version_no TEXT NOT NULL,
  name TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  control_policy TEXT NOT NULL DEFAULT 'warn'
    CHECK(control_policy IN ('warn','approve','block')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','pending_approval','approved','rejected','superseded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,version_no)
);

CREATE TABLE IF NOT EXISTS erp_tax_calendar_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  tax_type TEXT NOT NULL,
  title TEXT NOT NULL,
  due_date DATE NOT NULL,
  period_start DATE,
  period_end DATE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','submitted','paid','overdue','cancelled')),
  reminder_days INTEGER NOT NULL DEFAULT 7,
  reference_no TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_expense_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  category_id UUID REFERENCES erp_expense_categories(id),
  daily_limit NUMERIC(18,4),
  per_claim_limit NUMERIC(18,4),
  receipt_required BOOLEAN NOT NULL DEFAULT TRUE,
  mileage_rate NUMERIC(18,6),
  per_diem_rate NUMERIC(18,4),
  approver_role TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_recurring_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  name TEXT NOT NULL,
  category_id UUID REFERENCES erp_expense_categories(id),
  amount NUMERIC(18,4) NOT NULL CHECK(amount >= 0),
  cron_expression TEXT NOT NULL,
  next_run_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK(status IN ('draft','active','paused','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_financial_report_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  fiscal_period_id UUID NOT NULL REFERENCES erp_fiscal_periods(id),
  framework TEXT NOT NULL DEFAULT 'IFRS_FOR_SMES'
    CHECK(framework IN ('IFRS_FOR_SMES','FULL_IFRS')),
  trial_balance JSONB NOT NULL DEFAULT '{}'::jsonb,
  balance_sheet JSONB NOT NULL DEFAULT '{}'::jsonb,
  profit_loss JSONB NOT NULL DEFAULT '{}'::jsonb,
  cash_flow JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','approved','published','superseded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_sod_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  user_id UUID NOT NULL REFERENCES erp_users(id),
  conflicting_permissions TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open','accepted','remediated','waived')),
  review_note TEXT,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_access_review_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  review_period_start DATE NOT NULL,
  review_period_end DATE NOT NULL,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK(status IN ('draft','reviewed','approved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_period_lock_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  fiscal_period_id UUID NOT NULL REFERENCES erp_fiscal_periods(id),
  lock_level TEXT NOT NULL CHECK(lock_level IN ('open','soft_close','hard_close','reopened')),
  reason TEXT,
  action_user_id UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS erp_recurring_journals_next_idx
  ON erp_recurring_journals(company_id,status,next_run_at);
CREATE INDEX IF NOT EXISTS erp_cheque_register_status_idx
  ON erp_cheque_register(company_id,status,cheque_date);
CREATE INDEX IF NOT EXISTS erp_budget_versions_period_idx
  ON erp_budget_versions(company_id,period_start,period_end,status);
CREATE INDEX IF NOT EXISTS erp_tax_calendar_due_idx
  ON erp_tax_calendar_entries(company_id,due_date,status);
CREATE INDEX IF NOT EXISTS erp_period_lock_logs_period_idx
  ON erp_period_lock_logs(company_id,fiscal_period_id,created_at);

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
