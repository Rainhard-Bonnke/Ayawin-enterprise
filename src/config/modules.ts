import {
  Activity,
  Banknote,
  Bell,
  BriefcaseBusiness,
  Building2,
  ClipboardCheck,
  Database,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserCog,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type PermissionAction = "create" | "edit" | "approve" | "manage";

export type ModuleEntry = {
  id: string;
  title: string;
  route: string;
  tab?: string;
  parentId?: string;
  description?: string;
  icon: LucideIcon;
  order: number;
  permissions: {
    viewCodes: readonly string[];
    actionCodes: readonly string[];
  };
  documentTypes: readonly string[];
};

export type ModuleCrossLink = {
  id: string;
  title: string;
  route: string;
  order: number;
  permissionCodes: readonly string[];
  documentTypes: readonly string[];
};

export type ModuleNavigationItem =
  | { kind: "entry"; order: number; entry: ModuleEntry }
  | { kind: "crossLink"; order: number; link: ModuleCrossLink };

export type ModuleDefinition = {
  id: string;
  title: string;
  order: number;
  icon: LucideIcon;
  entries: readonly ModuleEntry[];
  crossLinks?: readonly ModuleCrossLink[];
};

export type SystemNavigationEntry = {
  id: string;
  title: string;
  route: string;
  icon: LucideIcon;
  viewCodes: readonly string[];
};

type EntryDefinition = Omit<ModuleEntry, "order" | "permissions"> & {
  actions: readonly PermissionAction[];
};

type ModuleDefinitionInput = Omit<ModuleDefinition, "entries"> & {
  entries: readonly EntryDefinition[];
};

const entry = (
  id: string,
  title: string,
  route: string,
  icon: LucideIcon,
  actions: readonly PermissionAction[] = [],
  documentTypes: readonly string[] = [],
  tab?: string,
): EntryDefinition => ({
  id,
  title,
  route,
  icon,
  actions,
  documentTypes,
  ...(tab ? { tab } : {}),
});

const crossLink = (
  id: string,
  title: string,
  route: string,
  permissionCodes: readonly string[],
  order: number,
  documentTypes: readonly string[] = [],
): ModuleCrossLink => ({ id, title, route, order, permissionCodes, documentTypes });

export const moduleEntryPermissionCode = (
  moduleId: string,
  entryId: string,
  action: "view" | PermissionAction,
) => `${moduleId}.${entryId.replace(/-/g, "_")}.${action}`;

const registryDefinitions: readonly ModuleDefinitionInput[] = [
  {
    id: "sales",
    title: "Sales",
    order: 1,
    icon: ShoppingCart,
    entries: [
      entry(
        "pos",
        "POS",
        "/pos",
        ShoppingCart,
        ["create"],
        ["pos_receipt", "x_report", "z_report", "till_count_sheet"],
      ),
      entry(
        "customer-relationship-management",
        "Customer Relationship Management",
        "/sales/crm/leads?tab=leads",
        UsersRound,
        ["create", "edit", "manage"],
        ["quotation", "customer_visit_report"],
        "leads",
      ),
      entry(
        "sales-orders",
        "Sales Orders",
        "/sales",
        ShoppingCart,
        ["create", "edit", "approve"],
        ["sales_order_confirmation", "proforma_invoice"],
      ),
      entry(
        "invoicing",
        "Invoicing",
        "/invoices",
        Receipt,
        ["create", "edit", "approve"],
        ["tax_invoice", "debit_note", "credit_note"],
      ),
      entry(
        "delivery-management",
        "Delivery Management",
        "/delivery",
        Truck,
        ["create", "edit", "approve"],
        [
          "pick_list",
          "load_dispatch_sheet",
          "delivery_note",
          "proof_of_delivery",
          "route_settlement_sheet",
        ],
      ),
      entry(
        "sales-returns",
        "Sales Returns",
        "/customer-credit-notes",
        Receipt,
        ["create", "approve"],
        ["return_authorisation", "goods_return_note", "credit_note", "refund_voucher"],
      ),
      entry(
        "receivables",
        "Receivables",
        "/accounts-receivable",
        Banknote,
        ["create", "edit", "approve", "manage"],
        [
          "official_receipt",
          "customer_statement",
          "overdue_reminder",
          "demand_letter",
          "ageing_report",
          "aged_receivables",
        ],
      ),
      entry(
        "pricing-and-discounts",
        "Pricing and Discounts",
        "/sales/pricing/promotions",
        Banknote,
        ["create", "edit", "approve", "manage"],
        ["price_list", "promotion_sheet"],
      ),
      entry(
        "sales-targets-and-commission",
        "Sales Targets and Commission",
        "/sales-targets",
        Activity,
        ["create", "edit", "approve", "manage"],
        ["target_sheet", "achievement_statement", "commission_statement"],
      ),
      entry("sales-reports", "Sales Reports", "/sales/reports", Activity, [], []),
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    order: 2,
    icon: Package,
    entries: [
      entry(
        "inventory-master",
        "Inventory Master",
        "/inventory-master",
        Database,
        ["create", "edit"],
        ["item_list", "barcode_shelf_labels"],
      ),
      entry(
        "stock-receiving",
        "Stock Receiving",
        "/goods-received",
        Package,
        ["create", "edit", "approve"],
        ["goods_received_note", "receiving_discrepancy_report", "rejection_note"],
      ),
      entry(
        "stock-transfer",
        "Stock Transfer",
        "/transfers",
        Truck,
        ["create", "approve"],
        ["transfer_request", "transfer_note", "transfer_receipt", "discrepancy_report"],
      ),
      entry(
        "stock-taking",
        "Stock Taking",
        "/stock-adjustments",
        ClipboardCheck,
        ["create", "approve"],
        ["stock_sheet", "count_summary", "variance_report", "stock_adjustment_voucher"],
      ),
      entry(
        "expiry",
        "Expiry",
        "/inventory-lots",
        Package,
        ["create", "approve"],
        ["expiry_report", "disposal_write_off_note"],
      ),
      entry(
        "reorder-points-and-replenishment",
        "Reorder Points and Replenishment",
        "/reorder-alerts",
        Activity,
        ["create", "edit", "manage"],
        ["reorder_suggestion_report"],
      ),
      entry(
        "valuation",
        "Valuation",
        "/inventory-valuation",
        Banknote,
        [],
        ["stock_valuation_report", "cost_adjustment_voucher"],
      ),
      entry(
        "returns",
        "Returns",
        "/material-returns",
        Receipt,
        ["create", "approve"],
        ["supplier_return_note", "material_return_note"],
      ),
      entry(
        "inventory-reports",
        "Inventory Reports",
        "/stock-analysis",
        Activity,
        [],
        ["material_requisition", "material_issue_note"],
      ),
    ],
  },
  {
    id: "finance",
    title: "Finance and Accounting",
    order: 3,
    icon: Wallet,
    entries: [
      entry(
        "general-ledger",
        "General Ledger",
        "/accounting",
        Wallet,
        ["create", "edit", "approve"],
        ["journal_voucher", "general_ledger_report", "chart_of_accounts"],
      ),
      entry(
        "accounts-payable",
        "Accounts Payable",
        "/accounts-payable",
        Banknote,
        ["create", "edit", "approve"],
        [
          "remittance_advice",
          "supplier_statement_reconciliation",
          "aged_payables",
          "balance_confirmation_letter",
          "supplier_invoice_register",
          "bill_approval_voucher",
        ],
      ),
      entry(
        "cash-and-bank",
        "Cash and Bank",
        "/cash-bank",
        Wallet,
        ["create", "edit", "approve"],
        [
          "payment_voucher",
          "receipt_voucher",
          "petty_cash_voucher",
          "bank_transfer_advice",
          "cheque_register",
          "bank_reconciliation_statement",
        ],
      ),
      entry(
        "budget-and-forecasting",
        "Budget and Forecasting",
        "/budget-forecasting",
        Activity,
        ["create", "edit", "approve", "manage"],
        ["budget_sheet", "budget_versus_actual", "cash_flow_forecast"],
      ),
      entry(
        "fixed-assets",
        "Fixed Assets",
        "/fixed-assets",
        BriefcaseBusiness,
        ["create", "edit", "approve"],
        [
          "acquisition_form",
          "asset_tag_label",
          "transfer_form",
          "disposal_form",
          "asset_register",
          "depreciation_schedule",
        ],
      ),
      entry(
        "tax-management",
        "Tax Management",
        "/tax-management",
        Receipt,
        ["create", "edit", "approve"],
        [
          "vat3_working_paper",
          "wht_schedule",
          "wht_certificate",
          "tax_calendar",
          "tax_computation_schedule",
        ],
      ),
      entry(
        "expenses",
        "Expenses",
        "/expenses-management",
        Receipt,
        ["create", "edit", "approve"],
        ["expense_claim_form", "expense_voucher", "mileage_log"],
      ),
      entry(
        "payroll-accounting",
        "Payroll Accounting",
        "/finance/payroll-accounting",
        Banknote,
        ["create", "edit", "approve"],
        ["payroll_journal"],
      ),
      entry(
        "financial-reporting",
        "Financial Reporting",
        "/financial-reporting",
        Activity,
        [],
        ["financial_statements_pack", "management_pack"],
      ),
      entry("multi-currency", "Multi-currency", "/multi-currency", Banknote, [
        "create",
        "edit",
        "approve",
      ]),
      entry("finance-reports", "Finance Reports", "/reports", Activity, [], []),
    ],
    crossLinks: [
      crossLink(
        "finance-accounts-receivable",
        "Accounts Receivable",
        "/accounts-receivable",
        ["sales.receivables.view"],
        0.5,
      ),
      crossLink(
        "finance-audit-compliance",
        "Audit and Compliance",
        "/audit-logs",
        ["platform.audit_logs.view"],
        9.5,
        ["audit_trail_report", "access_review_report", "auditor_pack"],
      ),
    ],
  },
  {
    id: "procurement",
    title: "Purchase and Procurement",
    order: 4,
    icon: Building2,
    entries: [
      entry(
        "supplier-management",
        "Supplier Management",
        "/suppliers",
        Building2,
        ["create", "edit", "approve"],
        ["supplier_application_form", "approved_supplier_list", "supplier_scorecard"],
      ),
      entry(
        "purchase-requisitions",
        "Purchase Requisitions",
        "/purchase-requisitions",
        ClipboardCheck,
        ["create", "edit", "approve"],
        ["purchase_requisition"],
      ),
      entry(
        "requests-for-quotation",
        "Requests for Quotation",
        "/procurement/rfq",
        Receipt,
        ["create", "edit", "approve", "manage"],
        ["request_for_quotation", "quotation_comparison", "award_recommendation"],
      ),
      entry(
        "purchase-orders",
        "Purchase Orders",
        "/procurement",
        Building2,
        ["create", "edit", "approve"],
        ["purchase_order", "po_amendment", "po_cancellation_notice"],
      ),
      entry(
        "purchase-returns",
        "Purchase Returns",
        "/supplier-credit-notes",
        Receipt,
        ["create", "approve"],
        ["purchase_return_note", "debit_note"],
      ),
      entry(
        "procurement-approval",
        "Procurement Approval",
        "/procurement/approvals",
        ClipboardCheck,
        ["approve"],
      ),
      entry(
        "contracts-and-tenders",
        "Contracts and Tenders",
        "/procurement/contracts-tenders",
        Building2,
        ["create", "edit", "approve"],
        [
          "tender_notice",
          "tender_opening_record",
          "bid_evaluation_sheet",
          "award_letter",
          "contract",
          "contract_expiry_notice",
        ],
      ),
      entry(
        "cost-and-expense-allocation",
        "Cost and Expense Allocation",
        "/procurement/cost-allocation",
        Banknote,
        ["create", "edit", "approve"],
        ["allocation_schedule", "cost_centre_statement"],
      ),
      entry("procurement-reports", "Procurement Reports", "/procurement/reports", Activity, [], []),
    ],
    crossLinks: [
      crossLink(
        "procurement-goods-received",
        "Goods Received",
        "/goods-received",
        ["inventory.stock_receiving.view"],
        3.25,
      ),
      crossLink(
        "procurement-supplier-invoicing",
        "Supplier Invoicing",
        "/accounts-payable",
        ["finance.accounts_payable.view"],
        3.5,
      ),
    ],
  },
  {
    id: "hr",
    title: "Human Resource",
    order: 5,
    icon: UserCog,
    entries: [
      entry(
        "employee-management",
        "Employee Management",
        "/hr",
        UserCog,
        ["create", "edit", "approve"],
        [
          "employee_profile",
          "employment_contract",
          "appointment_letter",
          "confirmation_letter",
          "promotion_letter",
          "transfer_letter",
          "resignation_acceptance",
          "termination_letter",
          "certificate_of_service",
          "employment_verification_letter",
        ],
      ),
      entry(
        "recruitment-and-hiring",
        "Recruitment and Hiring",
        "/hr?tab=recruitment",
        UsersRound,
        ["create", "edit", "approve", "manage"],
        [
          "manpower_requisition",
          "job_advertisement",
          "interview_score_sheet",
          "offer_letter",
          "rejection_letter",
          "onboarding_checklist",
        ],
        "recruitment",
      ),
      entry(
        "attendance-and-time",
        "Attendance and Time",
        "/hr?tab=attendance",
        ClipboardCheck,
        ["create", "edit", "approve"],
        ["attendance_report", "timesheet", "overtime_approval", "shift_roster"],
        "attendance",
      ),
      entry(
        "leave-management",
        "Leave Management",
        "/hr?tab=leave",
        ClipboardCheck,
        ["create", "edit", "approve"],
        ["leave_application", "leave_approval", "leave_balance_statement"],
        "leave",
      ),
      entry(
        "payroll-management",
        "Payroll Management",
        "/payroll",
        Banknote,
        ["create", "edit", "approve"],
        [
          "payslip",
          "payroll_register",
          "bank_payment_schedule",
          "p9",
          "statutory_returns",
          "final_dues_statement",
        ],
      ),
      entry(
        "performance-management",
        "Performance Management",
        "/hr/performance",
        Activity,
        ["create", "edit", "approve"],
        ["appraisal_form", "improvement_plan", "performance_summary"],
      ),
      entry(
        "training-and-development",
        "Training and Development",
        "/hr/training",
        UsersRound,
        ["create", "edit", "approve"],
        [
          "training_needs_analysis",
          "training_calendar",
          "training_attendance_sheet",
          "training_evaluation_form",
          "training_record",
        ],
      ),
      entry(
        "discipline-and-compliance",
        "Discipline and Compliance",
        "/hr/discipline",
        ShieldCheck,
        ["create", "edit", "approve"],
        [
          "incident_report",
          "show_cause_letter",
          "hearing_notice",
          "warning_letter",
          "outcome_letter",
          "grievance_form",
          "compliance_register",
        ],
      ),
      entry("employee-self-service", "Employee Self-Service", "/my-work", UserCog, ["create"], []),
      entry(
        "benefits-and-claims",
        "Benefits and Claims",
        "/hr/benefits-claims",
        Receipt,
        ["create", "edit", "approve"],
        ["benefit_enrolment_form", "claim_form", "claim_statement", "benefits_summary"],
      ),
      entry(
        "organisation-structure",
        "Organisation Structure",
        "/hr/organization",
        Building2,
        ["create", "edit", "manage"],
        ["organisation_chart", "position_description"],
      ),
      entry("hr-reports", "HR Reports", "/hr/reports", Activity, [], []),
    ],
  },
  {
    id: "platform",
    title: "Platform and Administration",
    order: 6,
    icon: Settings,
    entries: [
      entry("approvals-inbox", "Approvals Inbox", "/platform/approvals", ClipboardCheck, [
        "approve",
        "manage",
      ]),
      entry("documents", "Documents", "/documents", Receipt, ["create", "manage"]),
      entry("master-data", "Master Data", "/master-data", Database, ["create", "edit", "manage"]),
      entry("users-and-roles", "Users and Roles", "/users", ShieldCheck, [
        "create",
        "edit",
        "manage",
      ]),
      entry(
        "audit-logs",
        "Audit Logs",
        "/audit-logs",
        ClipboardCheck,
        [],
        ["audit_trail_report", "access_review_report", "auditor_pack"],
      ),
      entry(
        "integrations",
        "Integrations",
        "/settings?tab=phase2",
        Settings,
        ["manage"],
        [],
        "phase2",
      ),
      entry("import", "Import", "/import", Database, ["create", "manage"]),
      entry("settings", "Settings", "/settings", Settings, ["edit", "manage"]),
    ],
  },
];

export const moduleRegistry: readonly ModuleDefinition[] = registryDefinitions.map((module) => ({
  ...module,
  entries: module.entries.map(({ actions, ...item }, order) => ({
    ...item,
    order,
    permissions: {
      viewCodes: [moduleEntryPermissionCode(module.id, item.id, "view")],
      actionCodes: actions.map((action) => moduleEntryPermissionCode(module.id, item.id, action)),
    },
  })),
}));

export const systemNavigation: readonly SystemNavigationEntry[] = [
  { id: "dashboard", title: "Dashboard", route: "/", icon: Activity, viewCodes: [] },
];

export const registryEntries: readonly (ModuleEntry & { moduleId: string; moduleTitle: string })[] =
  moduleRegistry.flatMap((module) =>
    module.entries.map((item) => ({
      ...item,
      moduleId: module.id,
      moduleTitle: module.title,
    })),
  );

export function moduleNavigationItems(
  module: Pick<ModuleDefinition, "entries" | "crossLinks">,
): ModuleNavigationItem[] {
  return [
    ...module.entries.map((entry) => ({ kind: "entry" as const, order: entry.order, entry })),
    ...(module.crossLinks ?? []).map((link) => ({
      kind: "crossLink" as const,
      order: link.order,
      link,
    })),
  ].sort((left, right) => left.order - right.order);
}

export const legacyRouteRedirects: Readonly<Record<string, string>> = {
  "/sales/dashboard": "/sales?tab=credit",
  "/sales/crm": "/sales/crm/leads?tab=leads",
  "/sales/crm/opportunities": "/sales/crm/leads?tab=opportunities",
  "/sales/crm/quotations": "/sales/crm/leads?tab=quotes",
  "/customers": "/master-data?tab=customers",
  "/sales/crm/complaints": "/sales/crm/leads?tab=complaints",
  "/sales/delivery": "/delivery",
  "/sales/delivery/pick-lists": "/delivery?tab=pick-lists",
  "/sales/delivery/dispatch": "/delivery?tab=dispatch",
  "/route-closures": "/delivery?tab=route-closures",
  "/driver-stock": "/delivery?tab=driver-stock",
  "/sales/pricing": "/sales/pricing/promotions",
  "/sales/pricing/price-lists": "/sales/pricing/promotions?tab=price-lists",
  "/sales/pricing/discount-approvals": "/sales/pricing/promotions?tab=discount-approvals",
  "/inventory": "/inventory-master?tab=overview",
  "/inventory/receiving": "/goods-received",
  "/inventory/receiving/inspection": "/goods-received?tab=inspection",
  "/inventory/receiving/landed-costs": "/goods-received?tab=landed-costs",
  "/inventory/stock-taking": "/stock-adjustments",
  "/inventory/stock-taking/sheets": "/stock-adjustments?tab=sheets",
  "/inventory/stock-taking/counts": "/stock-adjustments?tab=counts",
  "/inventory/expiry": "/inventory-lots",
  "/quarantine": "/inventory-lots?tab=quarantine",
  "/inventory/replenishment": "/reorder-alerts",
  "/inventory/replenishment/suggestions": "/reorder-alerts?tab=suggestions",
  "/inventory/returns": "/material-returns",
  "/inventory/reports": "/stock-analysis",
  "/material-requisitions": "/stock-analysis?tab=material-requisitions",
  "/material-issues": "/stock-analysis?tab=material-issues",
  "/stock-movements": "/stock-analysis?tab=movements",
  "/accounting/chart-of-accounts": "/accounting?tab=chart-of-accounts",
  "/accounting/journals": "/accounting?tab=journals",
  "/accounting/opening-balances": "/accounting?tab=opening-balances",
  "/accounting/periods": "/accounting?tab=periods",
  "/accounting/branches": "/accounting?tab=branches",
  "/accounts-payable/bills": "/accounts-payable?tab=bills",
  "/accounts-payable/payments": "/accounts-payable?tab=payments",
  "/accounts-payable/withholding-tax": "/accounts-payable?tab=withholding-tax",
  "/cash-bank/accounts": "/cash-bank?tab=accounts",
  "/cash-bank/cash-book": "/cash-bank?tab=cash-book",
  "/cash-bank/petty-cash": "/cash-bank?tab=petty-cash",
  "/cash-bank/cheques": "/cash-bank?tab=cheques",
  "/cash-bank/transfers": "/cash-bank?tab=transfers",
  "/bank-reconciliation": "/cash-bank?tab=reconciliation",
  "/assets": "/fixed-assets?tab=register",
  "/depreciation": "/fixed-assets?tab=depreciation",
  "/fixed-assets/disposals": "/fixed-assets?tab=disposals",
  "/tax-management/vat": "/tax-management?tab=vat",
  "/tax-management/withholding": "/tax-management?tab=withholding",
  "/tax-management/etims": "/tax-management?tab=etims",
  "/tax-management/calendar": "/tax-management?tab=calendar",
  "/procurement/amendments": "/procurement?tab=purchase-orders",
  "/procurement/contracts": "/procurement/contracts-tenders?tab=contracts",
  "/procurement/tenders": "/procurement/contracts-tenders?tab=tenders",
  "/integrations": "/settings?tab=phase2",
  "/integrations/etims": "/settings?tab=phase2",
  "/integrations/mpesa": "/settings?tab=phase2",
  "/integrations/notifications": "/settings?tab=notifications",
  "/hr/recruitment": "/hr?tab=recruitment",
  "/leave-attendance": "/hr?tab=leave",
};

export const systemRoutes = [
  "/",
  "/_app",
  "/$",
  "/login",
  "/register",
  "/forgot-password",
] as const;
