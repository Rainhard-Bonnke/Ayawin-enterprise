CREATE TABLE IF NOT EXISTS erp_approval_requests (
  id TEXT PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  document_type TEXT NOT NULL,
  document_id TEXT NOT NULL,
  requested_by UUID NOT NULL REFERENCES erp_users(id),
  amount NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  workflow_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','approved','rejected','returned_for_changes','delegated')),
  current_step INTEGER NOT NULL,
  steps JSONB NOT NULL,
  actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS erp_approval_requests_company_status_idx
  ON erp_approval_requests(company_id, status, requested_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS erp_branches_company_id_id_uidx
  ON erp_branches(company_id, id);

CREATE TABLE IF NOT EXISTS erp_org_hierarchy_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  parent_id UUID,
  branch_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, id),
  CONSTRAINT erp_org_hierarchy_parent_company_fk
    FOREIGN KEY (company_id, parent_id) REFERENCES erp_org_hierarchy_nodes(company_id, id),
  CONSTRAINT erp_org_hierarchy_branch_company_fk
    FOREIGN KEY (company_id, branch_id) REFERENCES erp_branches(company_id, id)
);
CREATE INDEX IF NOT EXISTS erp_org_hierarchy_company_parent_idx
  ON erp_org_hierarchy_nodes(company_id, parent_id);

CREATE TABLE IF NOT EXISTS erp_branch_dimensions (
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  branch_id UUID NOT NULL,
  branch_name TEXT NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  allowed_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (company_id, branch_id),
  CONSTRAINT erp_branch_dimensions_branch_company_fk
    FOREIGN KEY (company_id, branch_id) REFERENCES erp_branches(company_id, id)
);

CREATE TABLE IF NOT EXISTS erp_notification_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES erp_companies(id),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  recipient TEXT NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  subject TEXT NOT NULL DEFAULT 'Reminder',
  message TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email','sms')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS erp_notification_reminders_due_idx
  ON erp_notification_reminders(company_id, status, due_at);

ALTER TABLE erp_document_attachments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

INSERT INTO erp_permissions (module, action, code, description) VALUES
  ('platform', 'view', 'approvals.view', 'View approval requests'),
  ('platform', 'create', 'approvals.create', 'Submit approval requests'),
  ('platform', 'approve', 'approvals.approve', 'Act on approval requests'),
  ('documents', 'view', 'documents.view', 'View document attachments'),
  ('documents', 'create', 'documents.create', 'Upload document attachments'),
  ('organization', 'view', 'org.view', 'View organization hierarchy'),
  ('organization', 'manage', 'org.manage', 'Manage organization hierarchy'),
  ('finance', 'manage', 'finance.branch.manage', 'Manage finance branch dimensions'),
  ('platform', 'view', 'notifications.view', 'View scheduled reminders'),
  ('platform', 'create', 'notifications.create', 'Schedule reminders')
ON CONFLICT (code) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions legacy ON legacy.code IN ('foundation.view','foundation.edit')
JOIN erp_role_permissions existing ON existing.role_id=role.id AND existing.permission_id=legacy.id
JOIN erp_permissions permission ON
  (permission.code='approvals.view' AND legacy.code IN ('foundation.view','foundation.edit')) OR
  (permission.code='approvals.create' AND legacy.code='foundation.edit') OR
  (permission.code='approvals.approve' AND legacy.code='foundation.edit')
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_role_permissions granted ON granted.role_id=role.id
JOIN erp_permissions legacy ON legacy.id=granted.permission_id
JOIN erp_permissions permission ON
  (permission.code IN ('documents.view','org.view','notifications.view') AND legacy.code IN ('foundation.view','foundation.edit')) OR
  (permission.code IN ('documents.create','org.manage','notifications.create') AND legacy.code='foundation.edit') OR
  (permission.code='finance.branch.manage' AND legacy.code IN ('foundation.edit','finance.create','finance.edit'))
ON CONFLICT (role_id, permission_id) DO NOTHING;
