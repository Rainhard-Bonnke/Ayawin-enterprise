-- Complete the Phase 1 finance budget permission when migration 130 was
-- applied before that permission was added to its role template.
INSERT INTO erp_permissions (module, action, code, description) VALUES
  ('finance', 'manage', 'finance.budget.manage', 'Manage finance budgets and forecasts')
ON CONFLICT (code) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions permission ON permission.code = 'finance.budget.manage'
WHERE role.name IN ('Owner', 'Finance Manager')
ON CONFLICT (role_id, permission_id) DO NOTHING;
