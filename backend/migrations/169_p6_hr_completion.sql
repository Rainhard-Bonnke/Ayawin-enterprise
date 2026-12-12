CREATE TABLE IF NOT EXISTS erp_hr_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  shift_code TEXT NOT NULL,
  name TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 0,
  overnight BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,shift_code)
);

CREATE TABLE IF NOT EXISTS erp_hr_rosters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  shift_id UUID NOT NULL REFERENCES erp_hr_shifts(id),
  roster_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','confirmed','cancelled','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,employee_id,roster_date)
);

CREATE TABLE IF NOT EXISTS erp_hr_timesheets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  hours_worked NUMERIC(7,2) NOT NULL DEFAULT 0,
  overtime_hours NUMERIC(7,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','rejected','paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  approved_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_hr_overtime_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  overtime_date DATE NOT NULL,
  hours NUMERIC(7,2) NOT NULL CHECK(hours > 0),
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','approved','rejected','paid')),
  requested_by UUID REFERENCES erp_users(id),
  approved_by UUID REFERENCES erp_users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_appraisal_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  name TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','calibration','completed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_appraisal_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  cycle_id UUID NOT NULL REFERENCES erp_appraisal_cycles(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  goal TEXT NOT NULL,
  kpi_name TEXT,
  target_value NUMERIC(18,4),
  actual_value NUMERIC(18,4),
  weight_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  manager_rating NUMERIC(5,2),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS erp_training_needs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  employee_id UUID REFERENCES erp_employees(id),
  department TEXT,
  need TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','critical')),
  status TEXT NOT NULL DEFAULT 'identified' CHECK(status IN ('identified','approved','planned','completed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  title TEXT NOT NULL,
  provider TEXT,
  session_start TIMESTAMPTZ,
  session_end TIMESTAMPTZ,
  cost NUMERIC(18,4) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','open','in_progress','completed','cancelled')),
  certificate_valid_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_training_enrolments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  session_id UUID NOT NULL REFERENCES erp_training_sessions(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  attendance_status TEXT NOT NULL DEFAULT 'enrolled' CHECK(attendance_status IN ('enrolled','attended','absent','completed','failed')),
  evaluation_score NUMERIC(5,2),
  certificate_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id,session_id,employee_id)
);

CREATE TABLE IF NOT EXISTS erp_discipline_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  case_no TEXT NOT NULL,
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  incident_type TEXT NOT NULL,
  incident_date DATE,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'investigation'
    CHECK(status IN ('reported','investigation','show_cause','hearing','warning','outcome','appeal','closed')),
  investigator_user_id UUID REFERENCES erp_users(id),
  outcome TEXT,
  warning_level INTEGER NOT NULL DEFAULT 0,
  warning_expires_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,case_no)
);

CREATE TABLE IF NOT EXISTS erp_grievances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  grievance_no TEXT NOT NULL,
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  subject TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigation','hearing','resolved','closed')),
  assigned_to UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,grievance_no)
);

CREATE TABLE IF NOT EXISTS erp_benefit_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  plan_code TEXT NOT NULL,
  name TEXT NOT NULL,
  plan_type TEXT NOT NULL CHECK(plan_type IN ('medical','pension','life','allowance','other')),
  annual_limit NUMERIC(18,4),
  taxable BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,plan_code)
);

CREATE TABLE IF NOT EXISTS erp_benefit_enrolments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  plan_id UUID NOT NULL REFERENCES erp_benefit_plans(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  effective_from DATE NOT NULL,
  effective_to DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('draft','pending','active','suspended','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,plan_id,employee_id,effective_from)
);

CREATE TABLE IF NOT EXISTS erp_benefit_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  claim_no TEXT NOT NULL,
  enrolment_id UUID NOT NULL REFERENCES erp_benefit_enrolments(id),
  claim_date DATE NOT NULL,
  amount NUMERIC(18,4) NOT NULL CHECK(amount > 0),
  attachment_url TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','approved','rejected','paid')),
  approved_by UUID REFERENCES erp_users(id),
  payment_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id),
  UNIQUE(company_id,claim_no)
);

CREATE TABLE IF NOT EXISTS erp_payroll_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  employee_id UUID NOT NULL REFERENCES erp_employees(id),
  loan_type TEXT NOT NULL CHECK(loan_type IN ('loan','advance','helb','sacco','other')),
  principal_amount NUMERIC(18,4) NOT NULL CHECK(principal_amount >= 0),
  monthly_deduction NUMERIC(18,4) NOT NULL CHECK(monthly_deduction >= 0),
  balance NUMERIC(18,4) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('draft','active','completed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE TABLE IF NOT EXISTS erp_hr_compliance_register (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  requirement TEXT NOT NULL,
  authority TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','submitted','compliant','overdue','waived')),
  evidence_url TEXT,
  responsible_user_id UUID REFERENCES erp_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES erp_users(id)
);

CREATE INDEX IF NOT EXISTS erp_hr_rosters_employee_date_idx
  ON erp_hr_rosters(company_id,employee_id,roster_date);
CREATE INDEX IF NOT EXISTS erp_hr_overtime_status_idx
  ON erp_hr_overtime_requests(company_id,status,overtime_date);
CREATE INDEX IF NOT EXISTS erp_appraisal_goals_cycle_idx
  ON erp_appraisal_goals(company_id,cycle_id,employee_id);
CREATE INDEX IF NOT EXISTS erp_discipline_cases_status_idx
  ON erp_discipline_cases(company_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS erp_benefit_claims_status_idx
  ON erp_benefit_claims(company_id,status,claim_date);
CREATE INDEX IF NOT EXISTS erp_payroll_loans_employee_idx
  ON erp_payroll_loans(company_id,employee_id,status);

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
