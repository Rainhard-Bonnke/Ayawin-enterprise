INSERT INTO erp_permissions (module, action, code, description) VALUES
  ('inventory', 'create', 'inventory.material_requisition.create', 'Create and issue internal material requisitions'),
  ('inventory', 'approve', 'inventory.material_requisition.approve', 'Approve or reject internal material requisitions')
ON CONFLICT (code) DO NOTHING;

-- Carry forward maker access previously assigned through procurement.create.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, permission.id
FROM (
  SELECT existing.company_id, existing.role_id
  FROM erp_role_permissions existing
  JOIN erp_permissions previous ON previous.id = existing.permission_id
  WHERE previous.code = 'procurement.create'
  UNION
  SELECT role.company_id, role.id AS role_id
  FROM erp_roles role
  WHERE role.name IN ('Owner', 'Admin', 'System Administrator', 'Storekeeper', 'Warehouse Manager')
) grants
JOIN erp_permissions permission ON permission.code = 'inventory.material_requisition.create'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Carry forward reviewer access previously assigned through procurement.approve.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, permission.id
FROM (
  SELECT existing.company_id, existing.role_id
  FROM erp_role_permissions existing
  JOIN erp_permissions previous ON previous.id = existing.permission_id
  WHERE previous.code = 'procurement.approve'
  UNION
  SELECT role.company_id, role.id AS role_id
  FROM erp_roles role
  WHERE role.name IN ('Owner', 'Admin', 'System Administrator', 'Warehouse Manager')
) grants
JOIN erp_permissions permission ON permission.code = 'inventory.material_requisition.approve'
ON CONFLICT (role_id, permission_id) DO NOTHING;
