-- Give material-return posting an Inventory-specific create permission.
INSERT INTO erp_permissions (module, action, code, description)
VALUES (
  'inventory',
  'create',
  'inventory.material_return.create',
  'Create material returns against posted inventory issues'
)
ON CONFLICT (code) DO NOTHING;

-- Preserve prior material-return access for roles that could create procurement
-- records, while granting the stock operation to inventory administrators.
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
  WHERE role.name IN (
    'Owner',
    'Admin',
    'System Administrator',
    'Storekeeper',
    'Warehouse Manager'
  )
) grants
JOIN erp_permissions permission ON permission.code = 'inventory.material_return.create'
ON CONFLICT (role_id, permission_id) DO NOTHING;
