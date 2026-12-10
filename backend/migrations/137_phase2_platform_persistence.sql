CREATE TABLE IF NOT EXISTS erp_approval_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  document_type TEXT NOT NULL,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, document_type)
);

CREATE TABLE IF NOT EXISTS erp_approval_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES erp_approval_workflows(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL CHECK(step_order > 0),
  approver_type TEXT NOT NULL CHECK(approver_type IN ('role','user','position')),
  approver_id TEXT NOT NULL,
  min_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  max_amount NUMERIC(18,4),
  mode TEXT NOT NULL DEFAULT 'sequential' CHECK(mode IN ('sequential','parallel')),
  require_all BOOLEAN NOT NULL DEFAULT TRUE,
  escalation_days INTEGER,
  UNIQUE(workflow_id, step_order, approver_type, approver_id)
);

CREATE TABLE IF NOT EXISTS erp_approval_delegations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  from_user_id UUID NOT NULL REFERENCES erp_users(id),
  to_user_id UUID NOT NULL REFERENCES erp_users(id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  document_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK(starts_at <= ends_at),
  CHECK(from_user_id <> to_user_id)
);

ALTER TABLE erp_approval_requests
  ADD COLUMN IF NOT EXISTS workflow_id UUID REFERENCES erp_approval_workflows(id),
  ADD COLUMN IF NOT EXISTS escalation_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS erp_approval_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  request_id TEXT NOT NULL REFERENCES erp_approval_requests(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  actor_id UUID NOT NULL REFERENCES erp_users(id),
  action TEXT NOT NULL CHECK(action IN ('approve','reject','return','delegate')),
  comment TEXT,
  delegated_from UUID REFERENCES erp_users(id),
  delegated_to UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(request_id, step_order, actor_id, action)
);

ALTER TABLE erp_document_attachments
  ADD COLUMN IF NOT EXISTS storage_key TEXT,
  ADD COLUMN IF NOT EXISTS storage_backend TEXT NOT NULL DEFAULT 'database',
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_by UUID REFERENCES erp_users(id),
  ADD COLUMN IF NOT EXISTS virus_status TEXT NOT NULL DEFAULT 'pending'
    CHECK(virus_status IN ('pending','clean','infected','failed')),
  ADD COLUMN IF NOT EXISTS download_url_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS erp_document_attachments_active_idx
  ON erp_document_attachments(company_id, document_type, document_id)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS erp_org_grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  minimum_salary NUMERIC(18,4) NOT NULL DEFAULT 0,
  maximum_salary NUMERIC(18,4) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, code),
  CHECK(maximum_salary >= minimum_salary)
);

CREATE TABLE IF NOT EXISTS erp_cost_centres (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  department_id UUID REFERENCES erp_org_departments(id),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, code)
);

ALTER TABLE erp_org_positions
  ADD COLUMN IF NOT EXISTS grade_id UUID REFERENCES erp_org_grades(id),
  ADD COLUMN IF NOT EXISTS headcount_budget INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_centre_id UUID REFERENCES erp_cost_centres(id);

ALTER TABLE erp_employees
  ADD COLUMN IF NOT EXISTS position_id UUID REFERENCES erp_org_positions(id);

ALTER TABLE erp_journal_lines
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES erp_branches(id),
  ADD COLUMN IF NOT EXISTS cost_centre_id UUID REFERENCES erp_cost_centres(id),
  ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES erp_org_departments(id);

UPDATE erp_journal_lines jl
SET branch_id = j.branch_id,
    department_id = CASE WHEN jl.department IS NULL THEN NULL ELSE (
      SELECT id FROM erp_org_departments d
      WHERE d.company_id = jl.company_id AND d.name = jl.department
      LIMIT 1
    ) END,
    cost_centre_id = CASE WHEN jl.cost_centre IS NULL THEN NULL ELSE (
      SELECT id FROM erp_cost_centres c
      WHERE c.company_id = jl.company_id AND c.code = jl.cost_centre
      LIMIT 1
    ) END
FROM erp_journals j
WHERE jl.journal_id = j.id
  AND j.status IN ('draft','cancelled')
  AND jl.branch_id IS NULL;

CREATE TABLE IF NOT EXISTS erp_dimension_gl_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  fiscal_period_id UUID NOT NULL REFERENCES erp_fiscal_periods(id),
  account_id UUID NOT NULL REFERENCES erp_chart_of_accounts(id),
  branch_id UUID REFERENCES erp_branches(id),
  cost_centre_id UUID REFERENCES erp_cost_centres(id),
  department_id UUID REFERENCES erp_org_departments(id),
  period_debit NUMERIC(18,4) NOT NULL DEFAULT 0,
  period_credit NUMERIC(18,4) NOT NULL DEFAULT 0,
  closing_debit NUMERIC(18,4) NOT NULL DEFAULT 0,
  closing_credit NUMERIC(18,4) NOT NULL DEFAULT 0,
  currency_code CHAR(3) NOT NULL DEFAULT 'KES',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(fiscal_period_id, account_id, branch_id, cost_centre_id, department_id)
);

CREATE TABLE IF NOT EXISTS erp_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  document_number TEXT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  storage_key TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version > 0),
  status TEXT NOT NULL DEFAULT 'final' CHECK(status IN ('draft','final','void','copy')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id, document_type, document_number, version)
);

CREATE TABLE IF NOT EXISTS erp_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  user_id UUID NOT NULL REFERENCES erp_users(id),
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  unread BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS erp_notifications_user_unread_idx
  ON erp_notifications(company_id, user_id, unread, created_at DESC);

CREATE TABLE IF NOT EXISTS erp_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  import_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'dry_run' CHECK(status IN ('dry_run','validated','applied','failed','rolled_back')),
  source_file TEXT,
  row_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  report JSONB NOT NULL DEFAULT '{}'::jsonb,
  backup_key TEXT,
  created_by UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  applied_at TIMESTAMPTZ,
  rolled_back_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS erp_migration_checksums (
  name TEXT PRIMARY KEY,
  checksum TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE erp_schema_migrations
  ADD COLUMN IF NOT EXISTS checksum TEXT;
