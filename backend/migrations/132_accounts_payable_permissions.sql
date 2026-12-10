-- Grant Accounts Payable its own least-privilege permission namespace.
INSERT INTO erp_permissions (module, action, code, description) VALUES
  ('finance', 'view', 'finance.ap.view', 'View accounts payable registers and lookups'),
  ('finance', 'create', 'finance.ap.create', 'Create supplier bills and payment drafts'),
  ('finance', 'approve', 'finance.ap.approve', 'Post supplier bills and payments')
ON CONFLICT (code) DO NOTHING;

-- Preserve every existing user's access to Accounts Payable while separating
-- it from the broader Purchase and Procurement navigation permission.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, ap_view.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN erp_permissions ap_view ON ap_view.code = 'finance.ap.view'
WHERE previous.code IN ('procurement.view', 'finance.view')
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, ap_create.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN erp_permissions ap_create ON ap_create.code = 'finance.ap.create'
WHERE previous.code = 'procurement.create'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, ap_approve.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN erp_permissions ap_approve ON ap_approve.code = 'finance.ap.approve'
WHERE previous.code = 'procurement.approve'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Keep seeded finance and audit roles useful without granting procurement-wide
-- navigation or allowing auditors to create or post financial records.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions permission ON
  (role.name IN ('Owner', 'Admin', 'System Administrator') AND permission.code IN ('finance.ap.view', 'finance.ap.create', 'finance.ap.approve')) OR
  (role.name = 'Accountant' AND permission.code IN ('finance.ap.view', 'finance.ap.create')) OR
  (role.name = 'Finance Manager' AND permission.code IN ('finance.ap.view', 'finance.ap.create', 'finance.ap.approve')) OR
  (role.name = 'Auditor' AND permission.code = 'finance.ap.view')
ON CONFLICT (role_id, permission_id) DO NOTHING;
