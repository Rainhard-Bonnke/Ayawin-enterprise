CREATE TABLE IF NOT EXISTS erp_p7_restore_drills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  drill_name TEXT NOT NULL,
  backup_path TEXT,
  restore_environment TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','running','passed','failed')),
  restore_duration_seconds INTEGER,
  recovery_objectives TEXT,
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_p7_uat_signoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  module_code TEXT NOT NULL,
  role_name TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  signed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','signed','rejected','expired')),
  evidence_url TEXT,
  exceptions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_p7_load_test_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  run_name TEXT NOT NULL,
  scenario TEXT NOT NULL,
  virtual_users INTEGER NOT NULL CHECK(virtual_users > 0),
  duration_seconds INTEGER NOT NULL CHECK(duration_seconds > 0),
  p95_ms INTEGER,
  rps NUMERIC(18,4),
  error_rate_percent NUMERIC(7,4),
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','running','passed','failed')),
  evidence_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_p7_data_subject_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  subject_type TEXT NOT NULL,
  subject_reference TEXT NOT NULL,
  request_type TEXT NOT NULL CHECK(request_type IN ('export','erasure','restriction','correction','objection')),
  status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','verified','processing','completed','rejected','overdue')),
  due_at TIMESTAMPTZ,
  response_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_p7_breach_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  incident_no TEXT NOT NULL,
  discovered_at TIMESTAMPTZ NOT NULL,
  description TEXT NOT NULL,
  affected_data TEXT,
  severity TEXT NOT NULL CHECK(severity IN ('low','medium','high','critical')),
  commissioner_notification_required BOOLEAN,
  commissioner_notified_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','contained','resolved','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,incident_no)
);

CREATE INDEX IF NOT EXISTS erp_p7_restore_status_idx ON erp_p7_restore_drills(company_id,status);
CREATE INDEX IF NOT EXISTS erp_p7_uat_status_idx ON erp_p7_uat_signoffs(company_id,module_code,status);
CREATE INDEX IF NOT EXISTS erp_p7_load_status_idx ON erp_p7_load_test_runs(company_id,status,created_at);
CREATE INDEX IF NOT EXISTS erp_p7_subject_status_idx ON erp_p7_data_subject_requests(company_id,status,due_at);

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
