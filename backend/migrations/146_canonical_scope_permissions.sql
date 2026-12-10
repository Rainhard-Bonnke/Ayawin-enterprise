CREATE TEMP TABLE canonical_scope_permissions (
  module_id TEXT NOT NULL,
  entry_id TEXT NOT NULL,
  actions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  legacy_scoped_codes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  legacy_module_code TEXT,
  PRIMARY KEY (module_id, entry_id)
) ON COMMIT DROP;

INSERT INTO canonical_scope_permissions
  (module_id, entry_id, actions, legacy_scoped_codes, legacy_module_code)
VALUES
  ('sales', 'pos', ARRAY['create'], ARRAY['sales.pos.view'], 'sales.view'),
  ('sales', 'customer-relationship-management', ARRAY['create','edit','manage'],
    ARRAY['sales.crm.view','sales.crm_leads.view','sales.crm_opportunities.view','sales.crm_quotations.view','sales.customers.view','sales.crm_complaints.view'],
    'sales.view'),
  ('sales', 'sales-orders', ARRAY['create','edit','approve'], ARRAY['sales.sales_orders.view'], 'sales.view'),
  ('sales', 'invoicing', ARRAY['create','edit','approve'], ARRAY['sales.invoices.view'], 'sales.view'),
  ('sales', 'delivery-management', ARRAY['create','edit','approve'],
    ARRAY['sales.delivery_management.view','sales.pick_lists.view','sales.dispatch.view','sales.delivery.view','sales.route_closures.view','sales.driver_stock.view'],
    'sales.view'),
  ('sales', 'sales-returns', ARRAY['create','approve'], ARRAY['sales.sales_returns.view'], 'sales.view'),
  ('sales', 'receivables', ARRAY['create','edit','approve','manage'],
    ARRAY['sales.accounts_receivable.view','finance.accounts_receivable.view'],
    'sales.view'),
  ('sales', 'pricing-and-discounts', ARRAY['create','edit','approve','manage'],
    ARRAY['sales.pricing.view','sales.price_lists.view','sales.promotions.view','sales.discount_approvals.view'],
    'sales.view'),
  ('sales', 'sales-targets-and-commission', ARRAY['create','edit','approve','manage'], ARRAY['sales.sales_targets.view'], 'sales.view'),
  ('sales', 'sales-reports', ARRAY[]::TEXT[], ARRAY['sales.sales_reports.view','reports.view'], 'sales.view'),
  ('inventory', 'inventory-master', ARRAY['create','edit'], ARRAY['inventory.item_master.view'], 'inventory.view'),
  ('inventory', 'stock-receiving', ARRAY['create','edit','approve'],
    ARRAY['inventory.stock_receiving.view','inventory.goods_received.view','inventory.receiving_inspection.view','inventory.landed_costs.view'],
    'inventory.view'),
  ('inventory', 'stock-transfer', ARRAY['create','approve'], ARRAY['inventory.stock_transfers.view'], 'inventory.view'),
  ('inventory', 'stock-taking', ARRAY['create','approve'],
    ARRAY['inventory.stock_taking.view','inventory.stock_sheets.view','inventory.stock_counts.view','inventory.stock_adjustments.view'],
    'inventory.view'),
  ('inventory', 'expiry', ARRAY['create','approve'],
    ARRAY['inventory.expiry_lots.view','inventory.lots_expiry.view','inventory.quarantine.view'],
    'inventory.view'),
  ('inventory', 'reorder-points-and-replenishment', ARRAY['create','edit','manage'],
    ARRAY['inventory.replenishment.view','inventory.reorder_alerts.view','inventory.replenishment_suggestions.view'],
    'inventory.view'),
  ('inventory', 'valuation', ARRAY[]::TEXT[], ARRAY['inventory.valuation.view'], 'inventory.view'),
  ('inventory', 'returns', ARRAY['create','approve'],
    ARRAY['inventory.inventory_returns.view','inventory.material_returns.view'],
    'inventory.view'),
  ('inventory', 'inventory-reports', ARRAY[]::TEXT[],
    ARRAY['inventory.inventory_reports.view','inventory.stock_analysis.view','inventory.stock_movements.view','inventory.material_requisitions.view','inventory.material_issues.view','reports.view'],
    'inventory.view'),
  ('finance', 'general-ledger', ARRAY['create','edit','approve'],
    ARRAY['finance.general_ledger.view','finance.chart_of_accounts.view','finance.journals.view','finance.opening_balances.view','finance.period_close.view','finance.branch_dimensions.view'],
    'finance.view'),
  ('finance', 'accounts-payable', ARRAY['create','edit','approve'],
    ARRAY['finance.accounts_payable.view','finance.supplier_bills.view','finance.supplier_payments.view','finance.withholding_tax.view','finance.supplier_credit_notes.view'],
    'finance.ap.view'),
  ('finance', 'cash-and-bank', ARRAY['create','edit','approve'],
    ARRAY['finance.cash_bank.view','finance.bank_accounts.view','finance.cash_book.view','finance.petty_cash.view','finance.cheques.view','finance.bank_transfers.view','finance.bank_reconciliation.view'],
    'finance.view'),
  ('finance', 'budget-and-forecasting', ARRAY['create','edit','approve','manage'], ARRAY['finance.budget_forecasting.view'], 'finance.view'),
  ('finance', 'fixed-assets', ARRAY['create','edit','approve'],
    ARRAY['finance.fixed_assets.view','finance.assets.view','finance.depreciation.view','finance.asset_disposals.view'],
    'finance.view'),
  ('finance', 'tax-management', ARRAY['create','edit','approve'],
    ARRAY['finance.tax.view','finance.vat.view','finance.withholding_tax_management.view','finance.etims.view','finance.tax_calendar.view'],
    'finance.view'),
  ('finance', 'expenses', ARRAY['create','edit','approve'], ARRAY['finance.expenses.view'], 'finance.view'),
  ('finance', 'payroll-accounting', ARRAY['create','edit','approve'], ARRAY['finance.payroll_accounting.view'], 'finance.view'),
  ('finance', 'financial-reporting', ARRAY[]::TEXT[], ARRAY['finance.financial_reporting.view'], 'finance.view'),
  ('finance', 'multi-currency', ARRAY['create','edit','approve'], ARRAY['finance.multi_currency.view'], 'finance.view'),
  ('finance', 'finance-reports', ARRAY[]::TEXT[], ARRAY['finance.finance_reports.view','reports.view'], 'finance.view'),
  ('procurement', 'supplier-management', ARRAY['create','edit','approve'], ARRAY['procurement.suppliers.view'], 'procurement.view'),
  ('procurement', 'purchase-requisitions', ARRAY['create','edit','approve'], ARRAY['procurement.purchase_requisitions.view'], 'procurement.view'),
  ('procurement', 'requests-for-quotation', ARRAY['create','edit','approve','manage'], ARRAY['procurement.rfq.view'], 'procurement.view'),
  ('procurement', 'purchase-orders', ARRAY['create','edit','approve'],
    ARRAY['procurement.purchase_orders.view','procurement.purchase_order_amendments.view'],
    'procurement.view'),
  ('procurement', 'purchase-returns', ARRAY['create','approve'], ARRAY['procurement.purchase_returns.view'], 'procurement.view'),
  ('procurement', 'procurement-approval', ARRAY['approve'], ARRAY['procurement.procurement_approvals.view'], 'procurement.view'),
  ('procurement', 'contracts-and-tenders', ARRAY['create','edit','approve'],
    ARRAY['procurement.contracts_tenders.view','procurement.contracts.view','procurement.tenders.view'],
    'procurement.view'),
  ('procurement', 'cost-and-expense-allocation', ARRAY['create','edit','approve'], ARRAY['procurement.cost_allocation.view'], 'procurement.view'),
  ('procurement', 'procurement-reports', ARRAY[]::TEXT[], ARRAY['procurement.procurement_reports.view','reports.view'], 'procurement.view'),
  ('hr', 'employee-management', ARRAY['create','edit','approve'], ARRAY['hr.employees.view'], 'hr.view'),
  ('hr', 'recruitment-and-hiring', ARRAY['create','edit','approve','manage'], ARRAY['hr.recruitment.view'], 'hr.view'),
  ('hr', 'attendance-and-time', ARRAY['create','edit','approve'], ARRAY['hr.attendance_time.view'], 'hr.view'),
  ('hr', 'leave-management', ARRAY['create','edit','approve'], ARRAY['hr.leave.view'], 'hr.view'),
  ('hr', 'payroll-management', ARRAY['create','edit','approve'], ARRAY['hr.payroll.view'], 'hr.view'),
  ('hr', 'performance-management', ARRAY['create','edit','approve'], ARRAY['hr.performance.view'], 'hr.view'),
  ('hr', 'training-and-development', ARRAY['create','edit','approve'], ARRAY['hr.training_development.view'], 'hr.view'),
  ('hr', 'discipline-and-compliance', ARRAY['create','edit','approve'], ARRAY['hr.discipline_compliance.view'], 'hr.view'),
  ('hr', 'employee-self-service', ARRAY['create'], ARRAY['hr.employee_self_service.view','hr.self.view'], 'hr.self.view'),
  ('hr', 'benefits-and-claims', ARRAY['create','edit','approve'], ARRAY['hr.benefits_claims.view'], 'hr.view'),
  ('hr', 'organisation-structure', ARRAY['create','edit','manage'], ARRAY['hr.organization_structure.view'], 'hr.view'),
  ('hr', 'hr-reports', ARRAY[]::TEXT[], ARRAY['hr.hr_reports.view','reports.view'], 'hr.view'),
  ('platform', 'approvals-inbox', ARRAY['approve','manage'], ARRAY['platform.approvals_inbox.view'], 'approvals.view'),
  ('platform', 'documents', ARRAY['create','manage'], ARRAY['platform.documents.view'], 'documents.view'),
  ('platform', 'master-data', ARRAY['create','edit','manage'], ARRAY['platform.master_data.view'], 'master_data.view'),
  ('platform', 'users-and-roles', ARRAY['create','edit','manage'], ARRAY['platform.users.view'], 'users.view'),
  ('platform', 'audit-logs', ARRAY[]::TEXT[], ARRAY['platform.audit_logs.view'], 'audit.view'),
  ('platform', 'integrations', ARRAY['manage'], ARRAY['platform.integrations.view'], 'foundation.view'),
  ('platform', 'import', ARRAY['create','manage'], ARRAY['platform.import.view'], 'master_data.view'),
  ('platform', 'settings', ARRAY['edit','manage'], ARRAY['platform.settings.view'], 'foundation.view');

INSERT INTO erp_permissions (module, action, code, description)
SELECT registry.module_id,
       action_name,
       registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.' || action_name,
       initcap(action_name) || ' access for ' || replace(registry.entry_id, '-', ' ')
FROM canonical_scope_permissions registry
CROSS JOIN LATERAL unnest(ARRAY['view']::TEXT[] || registry.actions) AS actions(action_name)
ON CONFLICT (code) DO NOTHING;

CREATE TEMP TABLE canonical_role_scopes (
  role_name TEXT NOT NULL,
  role_description TEXT NOT NULL,
  module_id TEXT NOT NULL,
  entry_ids TEXT[],
  PRIMARY KEY (role_name, module_id)
) ON COMMIT DROP;

INSERT INTO canonical_role_scopes (role_name, role_description, module_id, entry_ids) VALUES
  ('Owner', 'Owner role template with full system access', '*', NULL),
  ('Sales Representative', 'Sales order, customer, and delivery access', 'sales',
    ARRAY['pos','customer-relationship-management','sales-orders','delivery-management','receivables','pricing-and-discounts','sales-targets-and-commission','sales-reports']),
  ('Sales Representative', 'Sales order, customer, and delivery access', 'inventory', ARRAY['inventory-master']),
  ('Cashier', 'Point of sale and customer receipt access', 'sales', ARRAY['pos','receivables']),
  ('Sales Manager', 'Sales oversight, approvals, and targets', 'sales', NULL),
  ('Sales Manager', 'Sales oversight, approvals, and targets', 'inventory', NULL),
  ('Sales Manager', 'Sales oversight, approvals, and targets', 'finance', ARRAY['financial-reporting']),
  ('Storekeeper', 'Inventory and stock operations', 'inventory', NULL),
  ('Storekeeper', 'Inventory and stock operations', 'procurement', ARRAY['purchase-requisitions']),
  ('Procurement Officer', 'Supplier procurement and RFQ operations', 'procurement', NULL),
  ('Procurement Officer', 'Supplier procurement and RFQ operations', 'inventory', NULL),
  ('Accountant', 'Accounting and financial reporting', 'sales', NULL),
  ('Accountant', 'Accounting and financial reporting', 'inventory', NULL),
  ('Accountant', 'Accounting and financial reporting', 'finance', NULL),
  ('Accountant', 'Accounting and financial reporting', 'procurement', NULL),
  ('Finance Manager', 'Finance operations and approvals', '*', NULL),
  ('HR Officer', 'Human resource and recruitment operations', 'hr', NULL),
  ('HR Officer', 'Human resource and recruitment operations', 'finance', ARRAY['expenses']),
  ('Employee', 'Employee self-service', 'hr', ARRAY['employee-self-service']),
  ('Auditor', 'Read-only access and audit trail', '*', NULL);

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, permission.id
FROM erp_roles role
JOIN canonical_role_scopes scope
  ON scope.role_name = role.name
 AND scope.role_description = role.description
 AND role.is_system = TRUE
JOIN canonical_scope_permissions registry
  ON (scope.module_id = '*' OR scope.module_id = registry.module_id)
 AND (scope.entry_ids IS NULL OR registry.entry_id = ANY(scope.entry_ids))
JOIN erp_permissions permission
  ON permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, scoped_view.id
FROM erp_roles role
JOIN erp_role_permissions existing ON existing.role_id = role.id
JOIN erp_permissions previous ON previous.id = existing.permission_id
JOIN canonical_scope_permissions registry
  ON previous.code = ANY(registry.legacy_scoped_codes)
JOIN erp_permissions scoped_view
  ON scoped_view.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
WHERE NOT EXISTS (
SELECT 1
FROM canonical_role_scopes template
WHERE template.role_name = role.name
  AND template.role_description = role.description
  AND role.is_system = TRUE
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO erp_role_permissions (company_id, role_id, permission_id)
SELECT role.company_id, role.id, scoped_view.id
FROM erp_roles role
JOIN erp_role_permissions existing ON existing.role_id = role.id
JOIN erp_permissions previous ON previous.id = existing.permission_id
JOIN canonical_scope_permissions registry ON previous.code = registry.legacy_module_code
JOIN erp_permissions scoped_view
  ON scoped_view.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'
WHERE NOT EXISTS (
  SELECT 1
  FROM canonical_role_scopes template
  WHERE template.role_name = role.name
    AND template.role_description = role.description
    AND role.is_system = TRUE
)
  AND NOT EXISTS (
    SELECT 1
    FROM erp_role_permissions granted
    WHERE granted.role_id = role.id
      AND granted.permission_id = scoped_view.id
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;
