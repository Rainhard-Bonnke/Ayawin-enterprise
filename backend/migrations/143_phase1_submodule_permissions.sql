CREATE TEMP TABLE phase1_registry_permissions (
  module_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  legacy_view_codes TEXT[] NOT NULL,
  legacy_action_codes TEXT[] NOT NULL,
  sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (module_id, entry_id)
) ON COMMIT DROP;

INSERT INTO phase1_registry_permissions
  (module_id, entry_id, legacy_view_codes, legacy_action_codes, sensitive)
VALUES
  ('sales', 'sales-dashboard', ARRAY['sales.view'], ARRAY[]::text[], FALSE),
  ('sales', 'pos', ARRAY['sales.view'], ARRAY['sales.receipt.create'], FALSE),
  ('sales', 'crm', ARRAY['sales.view'], ARRAY[]::text[], FALSE),
  ('sales', 'crm-leads', ARRAY['sales.view'], ARRAY['sales.create'], FALSE),
  ('sales', 'crm-opportunities', ARRAY['sales.view'], ARRAY['sales.create'], FALSE),
  ('sales', 'crm-quotations', ARRAY['sales.view'], ARRAY['sales.create'], FALSE),
  ('sales', 'customers', ARRAY['sales.view'], ARRAY['sales.create'], FALSE),
  ('sales', 'crm-complaints', ARRAY['sales.view'], ARRAY['sales.create'], FALSE),
  ('sales', 'sales-orders', ARRAY['sales.view'], ARRAY['sales.order.create', 'sales.order.approve'], FALSE),
  ('sales', 'invoices', ARRAY['sales.view'], ARRAY['sales.invoice.create', 'sales.invoice.post'], FALSE),
  ('sales', 'delivery-management', ARRAY['sales.view'], ARRAY[]::text[], FALSE),
  ('sales', 'pick-lists', ARRAY['sales.view'], ARRAY['sales.delivery.post'], FALSE),
  ('sales', 'dispatch', ARRAY['sales.view'], ARRAY['sales.delivery.post'], FALSE),
  ('sales', 'delivery', ARRAY['sales.view', 'fleet.view'], ARRAY['sales.delivery.post'], FALSE),
  ('sales', 'route-closures', ARRAY['sales.view', 'fleet.view'], ARRAY['fleet.approve'], FALSE),
  ('sales', 'driver-stock', ARRAY['sales.view', 'fleet.view'], ARRAY['fleet.load', 'fleet.count'], FALSE),
  ('sales', 'sales-returns', ARRAY['sales.view'], ARRAY['sales.credit_note.create', 'sales.credit_note.approve'], FALSE),
  ('sales', 'pricing', ARRAY['sales.view'], ARRAY[]::text[], FALSE),
  ('sales', 'price-lists', ARRAY['sales.view'], ARRAY['sales.price_override'], FALSE),
  ('sales', 'promotions', ARRAY['sales.view'], ARRAY['sales.discount_approve'], FALSE),
  ('sales', 'discount-approvals', ARRAY['sales.view'], ARRAY['sales.discount_approve'], FALSE),
  ('sales', 'sales-targets', ARRAY['sales.view'], ARRAY['sales.target.manage'], FALSE),
  ('sales', 'sales-reports', ARRAY['sales.view', 'reports.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'item-master', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'stock-receiving', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'goods-received', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'receiving-inspection', ARRAY['inventory.view'], ARRAY['inventory.approve'], FALSE),
  ('inventory', 'landed-costs', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'stock-transfers', ARRAY['inventory.view'], ARRAY['inventory.adjust', 'inventory.approve'], FALSE),
  ('inventory', 'stock-taking', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'stock-sheets', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'stock-counts', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'stock-adjustments', ARRAY['inventory.view'], ARRAY['inventory.adjust', 'inventory.approve'], FALSE),
  ('inventory', 'expiry-lots', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'lots-expiry', ARRAY['inventory.view'], ARRAY['inventory.approve'], FALSE),
  ('inventory', 'quarantine', ARRAY['inventory.view'], ARRAY['inventory.approve'], FALSE),
  ('inventory', 'replenishment', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'reorder-alerts', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'replenishment-suggestions', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'valuation', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'inventory-returns', ARRAY['inventory.view'], ARRAY['inventory.adjust'], FALSE),
  ('inventory', 'material-requisitions', ARRAY['inventory.view'], ARRAY['inventory.material_requisition.create', 'inventory.material_requisition.approve'], FALSE),
  ('inventory', 'material-issues', ARRAY['inventory.view'], ARRAY['inventory.material_requisition.create'], FALSE),
  ('inventory', 'material-returns', ARRAY['inventory.view'], ARRAY['inventory.material_return.create'], FALSE),
  ('inventory', 'inventory-reports', ARRAY['inventory.view', 'reports.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'stock-analysis', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('inventory', 'stock-movements', ARRAY['inventory.view'], ARRAY[]::text[], FALSE),
  ('finance', 'general-ledger', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'chart-of-accounts', ARRAY['finance.view'], ARRAY['finance.edit'], FALSE),
  ('finance', 'journals', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'opening-balances', ARRAY['finance.view'], ARRAY['finance.edit'], FALSE),
  ('finance', 'period-close', ARRAY['finance.view'], ARRAY['finance.approve'], FALSE),
  ('finance', 'branch-dimensions', ARRAY['finance.view'], ARRAY['finance.branch.manage'], FALSE),
  ('finance', 'accounts-receivable', ARRAY['finance.view'], ARRAY['finance.create'], FALSE),
  ('finance', 'accounts-payable', ARRAY['finance.ap.view'], ARRAY['finance.ap.create', 'finance.ap.approve'], FALSE),
  ('finance', 'supplier-bills', ARRAY['finance.ap.view'], ARRAY['finance.ap.create'], FALSE),
  ('finance', 'supplier-payments', ARRAY['finance.ap.view'], ARRAY['finance.ap.create', 'finance.ap.approve'], FALSE),
  ('finance', 'withholding-tax', ARRAY['finance.ap.view'], ARRAY['tax.edit'], FALSE),
  ('finance', 'supplier-credit-notes', ARRAY['finance.ap.view'], ARRAY['finance.ap.create'], FALSE),
  ('finance', 'cash-bank', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'bank-accounts', ARRAY['finance.view'], ARRAY['finance.edit'], FALSE),
  ('finance', 'cash-book', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'petty-cash', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'cheques', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'bank-transfers', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'bank-reconciliation', ARRAY['finance.view'], ARRAY['finance.edit'], FALSE),
  ('finance', 'budget-forecasting', ARRAY['finance.view'], ARRAY['finance.budget.manage'], FALSE),
  ('finance', 'fixed-assets', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'assets', ARRAY['finance.view'], ARRAY['finance.edit'], FALSE),
  ('finance', 'depreciation', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'asset-disposals', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'tax', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'vat', ARRAY['finance.view'], ARRAY['tax.edit'], FALSE),
  ('finance', 'withholding-tax-management', ARRAY['finance.view'], ARRAY['tax.edit'], FALSE),
  ('finance', 'etims', ARRAY['finance.view'], ARRAY['tax.edit'], FALSE),
  ('finance', 'tax-calendar', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'expenses', ARRAY['finance.view'], ARRAY['finance.create', 'finance.approve'], FALSE),
  ('finance', 'payroll-accounting', ARRAY['finance.view'], ARRAY['finance.edit'], TRUE),
  ('finance', 'financial-reporting', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('finance', 'multi-currency', ARRAY['finance.view'], ARRAY[]::text[], FALSE),
  ('procurement', 'suppliers', ARRAY['procurement.view'], ARRAY['procurement.create'], FALSE),
  ('procurement', 'purchase-requisitions', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'rfq', ARRAY['procurement.view'], ARRAY['procurement.rfq.manage'], FALSE),
  ('procurement', 'purchase-orders', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'purchase-order-amendments', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'procurement-approvals', ARRAY['procurement.view'], ARRAY['procurement.approve'], FALSE),
  ('procurement', 'contracts-tenders', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'contracts', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'tenders', ARRAY['procurement.view'], ARRAY['procurement.create', 'procurement.approve'], FALSE),
  ('procurement', 'cost-allocation', ARRAY['procurement.view'], ARRAY['procurement.create'], FALSE),
  ('procurement', 'procurement-reports', ARRAY['procurement.view', 'reports.view'], ARRAY[]::text[], FALSE),
  ('hr', 'organization-structure', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], FALSE),
  ('hr', 'employees', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], FALSE),
  ('hr', 'recruitment', ARRAY['hr.view'], ARRAY['hr.recruitment.manage'], FALSE),
  ('hr', 'attendance-time', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], FALSE),
  ('hr', 'leave', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], FALSE),
  ('hr', 'payroll', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], TRUE),
  ('hr', 'performance', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], TRUE),
  ('hr', 'training-development', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], FALSE),
  ('hr', 'discipline-compliance', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], TRUE),
  ('hr', 'benefits-claims', ARRAY['hr.view'], ARRAY['hr.create', 'hr.approve'], TRUE),
  ('hr', 'hr-reports', ARRAY['hr.view', 'reports.view'], ARRAY[]::text[], FALSE),
  ('platform', 'approvals-inbox', ARRAY['approvals.view', 'foundation.view'], ARRAY['approvals.approve'], FALSE),
  ('platform', 'documents', ARRAY['documents.view', 'foundation.view'], ARRAY['documents.create'], FALSE),
  ('platform', 'master-data', ARRAY['master_data.view'], ARRAY['master_data.create', 'master_data.edit'], FALSE),
  ('platform', 'users', ARRAY['users.view'], ARRAY['users.edit', 'users.create'], TRUE),
  ('platform', 'audit-logs', ARRAY['audit.view'], ARRAY[]::text[], TRUE),
  ('platform', 'integrations', ARRAY['foundation.view'], ARRAY[]::text[], TRUE),
  ('platform', 'etims-integration', ARRAY['foundation.view'], ARRAY[]::text[], TRUE),
  ('platform', 'mpesa-integration', ARRAY['foundation.view'], ARRAY[]::text[], TRUE),
  ('platform', 'notifications-integration', ARRAY['foundation.view'], ARRAY[]::text[], TRUE),
  ('platform', 'import', ARRAY['master_data.view'], ARRAY['master_data.create'], TRUE),
  ('platform', 'settings', ARRAY['foundation.view'], ARRAY['foundation.edit'], FALSE);

INSERT INTO erp_permissions (module, action, code, description)
SELECT module_id, action_name,
       module_id || '.' || replace(entry_id, '-', '_') || '.' || action_name,
       initcap(action_name) || ' access for ' || replace(entry_id, '-', ' ')
FROM phase1_registry_permissions
CROSS JOIN (VALUES ('view'), ('create'), ('edit'), ('approve')) AS actions(action_name)
ON CONFLICT (code) DO NOTHING;

CREATE TEMP TABLE phase1_role_templates (
  role_name TEXT PRIMARY KEY,
  role_description TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO phase1_role_templates (role_name, role_description) VALUES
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
  ('Auditor', 'Read-only access and audit trail');

CREATE TEMP TABLE phase1_role_scopes (
  role_name TEXT NOT NULL,
  module_id TEXT NOT NULL,
  entry_ids TEXT[],
  include_sensitive BOOLEAN NOT NULL DEFAULT FALSE
) ON COMMIT DROP;

INSERT INTO phase1_role_scopes (role_name, module_id, entry_ids, include_sensitive) VALUES
  ('Owner', '*', NULL, TRUE),
  ('Sales Representative', 'sales', ARRAY['pos', 'crm', 'crm-leads', 'crm-opportunities', 'crm-quotations', 'customers', 'crm-complaints', 'sales-orders', 'delivery-management', 'pick-lists', 'dispatch', 'delivery', 'route-closures', 'driver-stock', 'pricing', 'price-lists', 'promotions', 'discount-approvals', 'sales-targets', 'sales-reports'], FALSE),
  ('Sales Representative', 'inventory', ARRAY['item-master'], FALSE),
  ('Sales Representative', 'finance', ARRAY['accounts-receivable'], FALSE),
  ('Cashier', 'sales', ARRAY['pos'], FALSE),
  ('Cashier', 'finance', ARRAY['accounts-receivable'], FALSE),
  ('Sales Manager', 'sales', NULL, FALSE),
  ('Sales Manager', 'inventory', NULL, FALSE),
  ('Sales Manager', 'finance', ARRAY['financial-reporting'], FALSE),
  ('Storekeeper', 'inventory', NULL, FALSE),
  ('Storekeeper', 'procurement', ARRAY['purchase-requisitions'], FALSE),
  ('Procurement Officer', 'procurement', NULL, FALSE),
  ('Procurement Officer', 'inventory', NULL, FALSE),
  ('Accountant', 'sales', NULL, FALSE),
  ('Accountant', 'inventory', NULL, FALSE),
  ('Accountant', 'procurement', NULL, FALSE),
  ('Accountant', 'finance', NULL, FALSE),
  ('Accountant', 'finance', ARRAY['payroll-accounting'], TRUE),
  ('Finance Manager', '*', NULL, TRUE),
  ('HR Officer', 'hr', NULL, TRUE),
  ('HR Officer', 'finance', ARRAY['expenses'], FALSE),
  ('Auditor', '*', NULL, TRUE);

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN phase1_role_templates template
  ON template.role_name = role.name
 AND template.role_description = role.description
 AND role.is_system = TRUE
JOIN phase1_role_scopes scope ON scope.role_name = template.role_name
JOIN phase1_registry_permissions registry
  ON (scope.module_id = '*' OR scope.module_id = registry.module_id)
 AND (scope.entry_ids IS NULL OR registry.entry_id = ANY(scope.entry_ids))
 AND (NOT registry.sensitive OR scope.include_sensitive)
JOIN erp_permissions permission
  ON permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Existing roles keep the views already granted by their prior permission
-- codes. Generic module grants do not expose sensitive workspaces.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, scoped_view.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN phase1_registry_permissions registry
  ON previous.code = ANY(registry.legacy_view_codes)
JOIN erp_permissions scoped_view
  ON scoped_view.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
WHERE NOT EXISTS (
    SELECT 1 FROM phase1_role_templates template
    WHERE template.role_name = (
      SELECT role.name FROM erp_roles role WHERE role.id = grants.role_id
    )
      AND template.role_description = (
        SELECT role.description FROM erp_roles role WHERE role.id = grants.role_id
      )
  )
  AND (
    NOT registry.sensitive
    OR previous.code NOT IN ('hr.view', 'finance.view', 'foundation.view', 'master_data.view')
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Inventory screens historically reachable through procurement.view retain
-- their navigation for existing procurement viewers.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, scoped_view.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN phase1_registry_permissions registry ON registry.module_id = 'inventory'
JOIN erp_permissions scoped_view
  ON scoped_view.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
WHERE previous.code = 'procurement.view'
  AND NOT EXISTS (
    SELECT 1 FROM phase1_role_templates template
    JOIN erp_roles role
      ON role.name = template.role_name
     AND role.description = template.role_description
     AND role.is_system = TRUE
    WHERE role.id = grants.role_id
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Carry forward equivalent existing create, edit, and approval grants only
-- for the sub-modules that previously used those exact permissions.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, scoped_permission.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN phase1_registry_permissions registry ON previous.code = ANY(registry.legacy_action_codes)
JOIN erp_permissions scoped_permission
  ON scoped_permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.create'
WHERE (
    previous.code LIKE '%.create'
    OR previous.code LIKE '%.adjust'
    OR previous.code LIKE '%.load'
    OR previous.code LIKE '%.count'
    OR previous.code LIKE '%.price_override'
  )
  AND NOT EXISTS (
    SELECT 1 FROM phase1_role_templates template
    JOIN erp_roles role
      ON role.name = template.role_name
     AND role.description = template.role_description
     AND role.is_system = TRUE
    WHERE role.id = grants.role_id
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, scoped_permission.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN phase1_registry_permissions registry ON previous.code = ANY(registry.legacy_action_codes)
JOIN erp_permissions scoped_permission
  ON scoped_permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.edit'
WHERE previous.code LIKE '%.edit'
  AND NOT EXISTS (
    SELECT 1 FROM phase1_role_templates template
    JOIN erp_roles role
      ON role.name = template.role_name
     AND role.description = template.role_description
     AND role.is_system = TRUE
    WHERE role.id = grants.role_id
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT grants.company_id, grants.role_id, scoped_permission.id
FROM erp_role_permissions grants
JOIN erp_permissions previous ON previous.id = grants.permission_id
JOIN phase1_registry_permissions registry ON previous.code = ANY(registry.legacy_action_codes)
JOIN erp_permissions scoped_permission
  ON scoped_permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.approve'
WHERE (
    previous.code LIKE '%.approve'
    OR previous.code LIKE '%.post'
    OR previous.code LIKE '%.discount_approve'
    OR previous.code LIKE '%.credit_override'
  )
  AND NOT EXISTS (
    SELECT 1 FROM phase1_role_templates template
    JOIN erp_roles role
      ON role.name = template.role_name
     AND role.description = template.role_description
     AND role.is_system = TRUE
    WHERE role.id = grants.role_id
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- New template roles receive only the scoped actions explicitly assigned to
-- their template. Owner has approval authority but no day-to-day create grant.
INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN phase1_role_templates template
  ON template.role_name = role.name
 AND template.role_description = role.description
 AND role.is_system = TRUE
JOIN phase1_registry_permissions registry
  ON role.name = 'Owner'
  OR (role.name = 'Sales Manager' AND registry.module_id = 'sales' AND registry.entry_id IN ('sales-orders', 'promotions', 'discount-approvals'))
  OR (role.name = 'Finance Manager' AND registry.module_id = 'finance')
  OR (role.name = 'Finance Manager' AND registry.module_id = 'hr' AND registry.entry_id = 'payroll')
JOIN erp_permissions permission
  ON permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.approve'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN phase1_role_templates template
  ON template.role_name = role.name
 AND template.role_description = role.description
 AND role.is_system = TRUE
JOIN phase1_registry_permissions registry
  ON (role.name = 'Sales Representative' AND registry.module_id = 'sales' AND registry.entry_id = 'sales-orders')
  OR (role.name = 'Cashier' AND registry.module_id = 'sales' AND registry.entry_id = 'pos')
  OR (role.name = 'Cashier' AND registry.module_id = 'finance' AND registry.entry_id = 'accounts-receivable')
  OR (role.name = 'Storekeeper' AND registry.module_id = 'procurement' AND registry.entry_id = 'purchase-requisitions')
  OR (role.name = 'HR Officer' AND registry.module_id = 'hr' AND registry.entry_id = 'payroll')
JOIN erp_permissions permission
  ON permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.create'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN phase1_role_templates template
  ON template.role_name = role.name
 AND template.role_description = role.description
 AND role.is_system = TRUE
JOIN erp_permissions permission ON permission.code = 'reports.view'
WHERE role.name IN ('Owner', 'Sales Manager', 'Accountant', 'Finance Manager', 'Auditor')
ON CONFLICT (role_id, permission_id) DO NOTHING;
