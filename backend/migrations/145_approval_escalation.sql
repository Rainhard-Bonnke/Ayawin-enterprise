ALTER TABLE erp_approval_steps
  ADD COLUMN IF NOT EXISTS escalation_approver_type TEXT,
  ADD COLUMN IF NOT EXISTS escalation_approver_id TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'erp_approval_steps_escalation_approver_type_check'
  ) THEN
    ALTER TABLE erp_approval_steps
      ADD CONSTRAINT erp_approval_steps_escalation_approver_type_check
      CHECK (escalation_approver_type IS NULL OR escalation_approver_type IN ('role','user','position'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'erp_approval_steps_escalation_approver_pair_check'
  ) THEN
    ALTER TABLE erp_approval_steps
      ADD CONSTRAINT erp_approval_steps_escalation_approver_pair_check
      CHECK ((escalation_approver_type IS NULL) = (escalation_approver_id IS NULL));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS erp_approval_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  request_id TEXT NOT NULL REFERENCES erp_approval_requests(id),
  step_order INTEGER NOT NULL,
  from_approver_type TEXT NOT NULL CHECK (from_approver_type IN ('role','user','position')),
  from_approver_id TEXT NOT NULL,
  to_approver_type TEXT NOT NULL CHECK (to_approver_type IN ('role','user','position')),
  to_approver_id TEXT NOT NULL,
  escalated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, step_order)
);

CREATE INDEX IF NOT EXISTS erp_approval_escalations_company_time_idx
  ON erp_approval_escalations(company_id, escalated_at DESC);

ALTER TABLE erp_approval_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_approval_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_approval_escalations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS erp_approval_workflows_company_isolation ON erp_approval_workflows;
CREATE POLICY erp_approval_workflows_company_isolation ON erp_approval_workflows
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));

DROP POLICY IF EXISTS erp_approval_steps_company_isolation ON erp_approval_steps;
CREATE POLICY erp_approval_steps_company_isolation ON erp_approval_steps
  USING (EXISTS (
    SELECT 1 FROM erp_approval_workflows workflow
    WHERE workflow.id = workflow_id
      AND workflow.company_id::text = current_setting('app.company_id', true)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM erp_approval_workflows workflow
    WHERE workflow.id = workflow_id
      AND workflow.company_id::text = current_setting('app.company_id', true)
  ));

DROP POLICY IF EXISTS erp_approval_escalations_company_isolation ON erp_approval_escalations;
CREATE POLICY erp_approval_escalations_company_isolation ON erp_approval_escalations
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));
