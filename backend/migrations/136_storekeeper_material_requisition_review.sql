-- Inventory teams may prepare and review internal requisitions, but the
-- material-control service rejects review by the request maker's same user id.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions permission ON permission.code = 'inventory.material_requisition.approve'
WHERE role.name IN ('Storekeeper', 'Warehouse Manager')
ON CONFLICT (role_id, permission_id) DO NOTHING;
