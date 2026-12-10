-- Phase 1 navigation permissions. Existing role grants are retained and these
-- additive codes are assigned to existing system/administrator roles.
ALTER TABLE erp_permissions DROP CONSTRAINT IF EXISTS erp_permissions_module_action_chk;
ALTER TABLE erp_permissions ADD CONSTRAINT erp_permissions_module_action_chk CHECK (action IN (
  'view','create','edit','delete','approve','export','price_override','discount_approve','credit_override',
  'order_create','order_approve','delivery_post','invoice_create','invoice_post','receipt_create','receipt_approve',
  'credit_note_create','credit_note_approve','prepare','production_certify','retry','target_manage','adjust','manage','self_view'
));

INSERT INTO erp_permissions (module, action, code, description) VALUES
  ('inventory', 'view', 'inventory.view', 'View inventory workspaces'),
  ('inventory', 'adjust', 'inventory.adjust', 'Create inventory adjustments'),
  ('inventory', 'approve', 'inventory.approve', 'Approve inventory adjustments'),
  ('procurement', 'manage', 'procurement.rfq.manage', 'Manage requests for quotation'),
  ('hr', 'manage', 'hr.recruitment.manage', 'Manage recruitment workflows'),
  ('finance', 'manage', 'finance.budget.manage', 'Manage finance budgets and forecasts'),
  ('hr', 'self_view', 'hr.self.view', 'View own employee self-service workspace')
ON CONFLICT (code) DO NOTHING;

INSERT INTO erp_roles (company_id, name, description, is_system)
SELECT company.id, template.name, template.description, TRUE
FROM erp_companies company
CROSS JOIN (VALUES
  ('Owner', 'Owner role template with full system access'),
  ('Sales Representative', 'Sales order, customer, and delivery access'),
  ('Cashier', 'Point of sale and customer receipt access'),
  ('Sales Manager', 'Sales oversight, approvals, and targets'),
  ('Storekeeper', 'Inventory and stock operations'),
  ('Procurement Officer', 'Supplier procurement and RFQ operations'),
  ('Accountant', 'Accounting and financial reporting'),
  ('Finance Manager', 'Finance operations and approvals'),
  ('HR Officer', 'Human resource and recruitment operations'),
  ('Employee', 'Employee self-service'),
  ('Auditor', 'Read-only access and audit trail')
) AS template(name, description)
WHERE NOT EXISTS (
  SELECT 1 FROM erp_roles existing WHERE existing.company_id = company.id AND existing.name = template.name
);

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions permission ON
  (role.name = 'Owner') OR
  (role.name = 'Sales Representative' AND permission.code IN ('sales.view','sales.create','sales.order.create','sales.invoice.create','sales.delivery.post')) OR
  (role.name = 'Cashier' AND permission.code IN ('sales.view','sales.invoice.create','sales.receipt.create')) OR
  (role.name = 'Sales Manager' AND permission.code LIKE 'sales.%') OR
  (role.name = 'Storekeeper' AND permission.code IN ('inventory.view','inventory.adjust','procurement.view')) OR
  (role.name = 'Procurement Officer' AND permission.code IN ('procurement.view','procurement.create','procurement.rfq.manage')) OR
  (role.name = 'Accountant' AND (permission.code IN ('finance.view','finance.create','finance.export') OR permission.code IN ('sales.view','reports.view'))) OR
  (role.name = 'Finance Manager' AND (permission.code LIKE 'finance.%' OR permission.code IN ('sales.view','reports.view'))) OR
  (role.name = 'HR Officer' AND permission.code LIKE 'hr.%') OR
  (role.name = 'Employee' AND permission.code IN ('hr.self.view')) OR
  (role.name = 'Auditor' AND (permission.code LIKE '%.view' OR permission.code = 'audit.export'))
WHERE role.name IN ('Owner','Sales Representative','Cashier','Sales Manager','Storekeeper','Procurement Officer','Accountant','Finance Manager','HR Officer','Employee','Auditor')
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grant_permission.company_id, grant_permission.role_id, replacement.id
FROM erp_role_permissions grant_permission
JOIN erp_permissions legacy ON legacy.id = grant_permission.permission_id
JOIN erp_role_permissions legacy_view ON legacy_view.role_id = grant_permission.role_id
JOIN erp_permissions view_permission ON view_permission.id = legacy_view.permission_id AND view_permission.code = 'procurement.view'
JOIN erp_permissions replacement ON replacement.code = 'inventory.adjust'
WHERE legacy.code = 'procurement.create'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grant_permission.company_id, grant_permission.role_id, replacement.id
FROM erp_role_permissions grant_permission
JOIN erp_permissions legacy ON legacy.id = grant_permission.permission_id
JOIN erp_role_permissions legacy_view ON legacy_view.role_id = grant_permission.role_id
JOIN erp_permissions view_permission ON view_permission.id = legacy_view.permission_id AND view_permission.code = 'procurement.view'
JOIN erp_permissions replacement ON replacement.code = 'inventory.approve'
WHERE legacy.code = 'procurement.approve'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Carry every existing inventory viewer forward to inventory.view so replacing
-- the former procurement permission on inventory screens does not remove access.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT old_permission.company_id, old_permission.role_id, inventory_permission.id
FROM erp_role_permissions old_permission
JOIN erp_permissions procurement_permission ON procurement_permission.id = old_permission.permission_id
JOIN erp_permissions inventory_permission ON inventory_permission.code = 'inventory.view'
WHERE procurement_permission.code = 'procurement.view'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Preserve access for current administrator roles while additive module grants
-- are rolled out; do not revoke or overwrite any existing role assignments.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
CROSS JOIN erp_permissions permission
WHERE role.name IN ('Admin', 'System Administrator')
  AND permission.code IN (
    'inventory.view', 'inventory.adjust', 'inventory.approve',
    'procurement.rfq.manage', 'hr.recruitment.manage'
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN erp_permissions permission ON
  (role.name IN ('Storekeeper', 'Warehouse Manager') AND permission.code IN ('inventory.view', 'inventory.adjust')) OR
  (role.name IN ('Sales Manager', 'Manager') AND permission.code IN ('sales.view', 'sales.target.manage')) OR
  (role.name IN ('Procurement Officer', 'Procurement Manager') AND permission.code IN ('procurement.view', 'procurement.rfq.manage')) OR
  (role.name IN ('HR Officer', 'HR Manager') AND permission.code IN ('hr.view', 'hr.recruitment.manage'))
ON CONFLICT (role_id, permission_id) DO NOTHING;
