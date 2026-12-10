import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  legacyRouteRedirects,
  moduleNavigationItems,
  moduleRegistry,
  registryEntries,
  systemRoutes,
} from "./modules";
import {
  canAccessPath,
  isRegistryRouteActive,
  registryEntryForUrl,
  searchVisibleModules,
  visibleModulesForUser,
} from "@/lib/rbac";

describe("module registry", () => {
  it("groups view and action codes under each entry's permissions", () => {
    const inventory = registryEntries.find((entry) => entry.id === "stock-taking");

    expect(inventory?.permissions.viewCodes).toEqual(["inventory.stock_taking.view"]);
    expect(inventory?.permissions.actionCodes).toEqual([
      "inventory.stock_taking.create",
      "inventory.stock_taking.approve",
    ]);
  });

  it("includes multi-currency in Finance and grants the finance viewer access", () => {
    const multiCurrency = registryEntries.find((entry) => entry.route === "/multi-currency");

    expect(multiCurrency?.moduleId).toBe("finance");
    expect(multiCurrency?.permissions.viewCodes).toEqual(["finance.multi_currency.view"]);
    expect(
      canAccessPath({ permissions: ["finance.multi_currency.view"] } as never, "/multi-currency"),
    ).toBe(true);
  });

  it("gives Accounts Payable a Finance-specific view and action permission set", () => {
    const accountsPayable = registryEntries.find((entry) => entry.route === "/accounts-payable");
    expect(accountsPayable?.moduleId).toBe("finance");
    expect(accountsPayable?.permissions.viewCodes).toEqual(["finance.accounts_payable.view"]);
    expect(accountsPayable?.permissions.actionCodes).toEqual([
      "finance.accounts_payable.create",
      "finance.accounts_payable.edit",
      "finance.accounts_payable.approve",
    ]);
    expect(
      canAccessPath(
        { permissions: ["finance.accounts_payable.view"] } as never,
        "/accounts-payable",
      ),
    ).toBe(true);
    expect(canAccessPath({ permissions: ["finance.view"] } as never, "/accounts-payable")).toBe(
      false,
    );
  });

  it("keeps inventory authorization independent from procurement permissions", () => {
    const receiving = registryEntries.find((entry) => entry.id === "stock-receiving");
    expect(receiving?.permissions.viewCodes).toEqual(["inventory.stock_receiving.view"]);
    expect(
      canAccessPath(
        { permissions: ["inventory.stock_receiving.view"] } as never,
        "/goods-received",
      ),
    ).toBe(true);
    expect(canAccessPath({ permissions: ["procurement.view"] } as never, "/goods-received")).toBe(
      false,
    );
  });

  it("uses the canonical CRM route with a shareable tab", () => {
    const crm = registryEntries.find((entry) => entry.id === "customer-relationship-management");
    expect(crm?.route).toBe("/sales/crm/leads?tab=leads");
    expect(
      canAccessPath(
        { permissions: ["sales.customer_relationship_management.view"] } as never,
        crm!.route,
      ),
    ).toBe(true);
  });

  it("uses validated URL tabs as distinct deep links for HR workspaces", () => {
    expect(registryEntryForUrl("/hr?tab=attendance")?.id).toBe("attendance-and-time");
    expect(registryEntryForUrl("/hr?tab=leave")?.id).toBe("leave-management");
    expect(isRegistryRouteActive("/hr?tab=attendance", "/hr?tab=attendance")).toBe(true);
    expect(isRegistryRouteActive("/hr?tab=attendance", "/hr?tab=leave")).toBe(false);
    expect(isRegistryRouteActive("/hr", "/hr?tab=attendance")).toBe(false);
    expect(
      canAccessPath({ permissions: ["hr.leave_management.view"] } as never, "/hr?tab=leave"),
    ).toBe(true);
  });

  it("allows registered HR recruitment through its view permission", () => {
    expect(
      canAccessPath(
        { permissions: ["hr.recruitment_and_hiring.view"] } as never,
        "/hr?tab=recruitment",
      ),
    ).toBe(true);
  });

  it("allows action-only direct routes without exposing view-only navigation", () => {
    const salesRep = { permissions: ["sales.sales_orders.create"] } as never;
    expect(canAccessPath(salesRep, "/")).toBe(true);
    expect(canAccessPath(salesRep, "/sales")).toBe(true);
    expect(visibleModulesForUser(salesRep)).toEqual([]);
  });

  it("searches only permitted registered workspaces", () => {
    const user = {
      permissions: ["sales.delivery_management.view"],
    } as never;
    const results = searchVisibleModules(user, "delivery");
    expect(results.flatMap((module) => module.entries.map((entry) => entry.id))).toEqual([
      "delivery-management",
    ]);
    expect(searchVisibleModules(user, "accounts receivable")).toEqual([]);
  });

  it("has unique canonical routes and titles", () => {
    expect(new Set(registryEntries.map((entry) => entry.route)).size).toBe(registryEntries.length);
    expect(new Set(registryEntries.map((entry) => entry.title)).size).toBe(registryEntries.length);
  });

  it("maps the complete authoritative Attachment 2 document catalogue", () => {
    const assigned = new Set([
      ...registryEntries.flatMap((entry) => entry.documentTypes),
      ...moduleRegistry.flatMap((module) =>
        (module.crossLinks ?? []).flatMap((link) => link.documentTypes),
      ),
    ]);
    const catalogue = new Set([
      "quotation",
      "customer_visit_report",
      "pos_receipt",
      "x_report",
      "z_report",
      "till_count_sheet",
      "sales_order_confirmation",
      "proforma_invoice",
      "tax_invoice",
      "debit_note",
      "credit_note",
      "pick_list",
      "load_dispatch_sheet",
      "delivery_note",
      "proof_of_delivery",
      "route_settlement_sheet",
      "return_authorisation",
      "goods_return_note",
      "refund_voucher",
      "official_receipt",
      "customer_statement",
      "overdue_reminder",
      "demand_letter",
      "ageing_report",
      "aged_receivables",
      "price_list",
      "promotion_sheet",
      "target_sheet",
      "achievement_statement",
      "commission_statement",
      "item_list",
      "barcode_shelf_labels",
      "goods_received_note",
      "receiving_discrepancy_report",
      "rejection_note",
      "transfer_request",
      "transfer_note",
      "transfer_receipt",
      "discrepancy_report",
      "stock_sheet",
      "count_summary",
      "variance_report",
      "stock_adjustment_voucher",
      "expiry_report",
      "disposal_write_off_note",
      "reorder_suggestion_report",
      "stock_valuation_report",
      "cost_adjustment_voucher",
      "supplier_return_note",
      "material_return_note",
      "material_requisition",
      "material_issue_note",
      "journal_voucher",
      "general_ledger_report",
      "chart_of_accounts",
      "payment_voucher",
      "receipt_voucher",
      "petty_cash_voucher",
      "bank_transfer_advice",
      "cheque_register",
      "bank_reconciliation_statement",
      "remittance_advice",
      "supplier_statement_reconciliation",
      "aged_payables",
      "balance_confirmation_letter",
      "budget_sheet",
      "budget_versus_actual",
      "cash_flow_forecast",
      "acquisition_form",
      "asset_tag_label",
      "transfer_form",
      "disposal_form",
      "asset_register",
      "depreciation_schedule",
      "vat3_working_paper",
      "wht_schedule",
      "wht_certificate",
      "tax_calendar",
      "tax_computation_schedule",
      "expense_claim_form",
      "expense_voucher",
      "mileage_log",
      "financial_statements_pack",
      "management_pack",
      "audit_trail_report",
      "access_review_report",
      "auditor_pack",
      "supplier_application_form",
      "approved_supplier_list",
      "supplier_scorecard",
      "purchase_requisition",
      "request_for_quotation",
      "quotation_comparison",
      "award_recommendation",
      "purchase_order",
      "po_amendment",
      "po_cancellation_notice",
      "supplier_invoice_register",
      "bill_approval_voucher",
      "purchase_return_note",
      "tender_notice",
      "tender_opening_record",
      "bid_evaluation_sheet",
      "award_letter",
      "contract",
      "contract_expiry_notice",
      "allocation_schedule",
      "cost_centre_statement",
      "organisation_chart",
      "position_description",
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
      "manpower_requisition",
      "job_advertisement",
      "interview_score_sheet",
      "offer_letter",
      "rejection_letter",
      "onboarding_checklist",
      "attendance_report",
      "timesheet",
      "overtime_approval",
      "shift_roster",
      "leave_application",
      "leave_approval",
      "leave_balance_statement",
      "payslip",
      "payroll_register",
      "bank_payment_schedule",
      "p9",
      "statutory_returns",
      "final_dues_statement",
      "payroll_journal",
      "appraisal_form",
      "improvement_plan",
      "performance_summary",
      "training_needs_analysis",
      "training_calendar",
      "training_attendance_sheet",
      "training_evaluation_form",
      "training_record",
      "incident_report",
      "show_cause_letter",
      "hearing_notice",
      "warning_letter",
      "outcome_letter",
      "grievance_form",
      "compliance_register",
      "benefit_enrolment_form",
      "claim_form",
      "claim_statement",
      "benefits_summary",
    ]);

    expect(assigned).toEqual(catalogue);
  });

  it("places delivery under Sales and fixed assets under Finance", () => {
    expect(registryEntries.find((entry) => entry.route === "/delivery")?.moduleId).toBe("sales");
    expect(registryEntries.find((entry) => entry.route === "/fixed-assets")?.moduleId).toBe(
      "finance",
    );
    expect(moduleRegistry.map((module) => module.title)).toContain("Human Resource");
  });

  it("matches the authoritative scope tree, including cross-link order", () => {
    const tree = (moduleId: string) => {
      const module = moduleRegistry.find((candidate) => candidate.id === moduleId)!;
      return moduleNavigationItems(module).map((item) =>
        item.kind === "entry" ? item.entry.title : `${item.link.title} (link)`,
      );
    };

    expect(moduleRegistry.map((module) => module.title)).toEqual([
      "Sales",
      "Inventory",
      "Finance and Accounting",
      "Purchase and Procurement",
      "Human Resource",
      "Platform and Administration",
    ]);
    expect(tree("sales")).toEqual([
      "POS",
      "Customer Relationship Management",
      "Sales Orders",
      "Invoicing",
      "Delivery Management",
      "Sales Returns",
      "Receivables",
      "Pricing and Discounts",
      "Sales Targets and Commission",
      "Sales Reports",
    ]);
    expect(tree("inventory")).toEqual([
      "Inventory Master",
      "Stock Receiving",
      "Stock Transfer",
      "Stock Taking",
      "Expiry",
      "Reorder Points and Replenishment",
      "Valuation",
      "Returns",
      "Inventory Reports",
    ]);
    expect(tree("finance")).toEqual([
      "General Ledger",
      "Accounts Receivable (link)",
      "Accounts Payable",
      "Cash and Bank",
      "Budget and Forecasting",
      "Fixed Assets",
      "Tax Management",
      "Expenses",
      "Payroll Accounting",
      "Financial Reporting",
      "Multi-currency",
      "Audit and Compliance (link)",
      "Finance Reports",
    ]);
    expect(tree("procurement")).toEqual([
      "Supplier Management",
      "Purchase Requisitions",
      "Requests for Quotation",
      "Purchase Orders",
      "Goods Received (link)",
      "Supplier Invoicing (link)",
      "Purchase Returns",
      "Procurement Approval",
      "Contracts and Tenders",
      "Cost and Expense Allocation",
      "Procurement Reports",
    ]);
    expect(tree("hr")).toEqual([
      "Employee Management",
      "Recruitment and Hiring",
      "Attendance and Time",
      "Leave Management",
      "Payroll Management",
      "Performance Management",
      "Training and Development",
      "Discipline and Compliance",
      "Employee Self-Service",
      "Benefits and Claims",
      "Organisation Structure",
      "HR Reports",
    ]);
    expect(tree("platform")).toEqual([
      "Approvals Inbox",
      "Documents",
      "Master Data",
      "Users and Roles",
      "Audit Logs",
      "Integrations",
      "Import",
      "Settings",
    ]);
    expect(moduleRegistry.find((module) => module.id === "finance")?.crossLinks).toMatchObject([
      {
        id: "finance-accounts-receivable",
        title: "Accounts Receivable",
        route: "/accounts-receivable",
      },
      { id: "finance-audit-compliance", title: "Audit and Compliance", route: "/audit-logs" },
    ]);
    expect(moduleRegistry.find((module) => module.id === "procurement")?.crossLinks).toMatchObject([
      { id: "procurement-goods-received", title: "Goods Received", route: "/goods-received" },
      {
        id: "procurement-supplier-invoicing",
        title: "Supplier Invoicing",
        route: "/accounts-payable",
      },
    ]);
  });

  it("preserves legacy URL redirects for removed sub-module paths", () => {
    expect(legacyRouteRedirects["/driver-stock"]).toBe("/delivery?tab=driver-stock");
    expect(legacyRouteRedirects["/material-requisitions"]).toBe(
      "/stock-analysis?tab=material-requisitions",
    );
    expect(
      canAccessPath({ permissions: ["sales.delivery_management.view"] } as never, "/delivery"),
    ).toBe(true);
  });

  it("registers every application file route or marks it as a system route", () => {
    const routeDirectory = resolve(process.cwd(), "src/routes");
    const registeredPaths = new Set([
      ...registryEntries.map((entry) => entry.route.split("?")[0]),
      ...Object.keys(legacyRouteRedirects),
      ...moduleRegistry.flatMap((module) =>
        (module.crossLinks ?? []).map((link) => link.route.split("?")[0]),
      ),
    ]);
    const systemPathSet = new Set<string>(systemRoutes);
    for (const filename of readdirSync(routeDirectory).filter((name) => name.endsWith(".tsx"))) {
      const source = readFileSync(resolve(routeDirectory, filename), "utf8");
      const route = source.match(/createFileRoute\("([^"]+)"\)/)?.[1];
      if (!route) continue;
      const publicPath = route.replace(/^\/_app(?=\/|$)/, "") || "/";
      expect(
        registeredPaths.has(publicPath) ||
          systemPathSet.has(route) ||
          systemPathSet.has(publicPath),
        `${filename} (${publicPath}) must be in the module registry or marked system`,
      ).toBe(true);
    }
  });

  it("keeps every route file below the 400-line limit", () => {
    const routeDirectory = resolve(process.cwd(), "src/routes");
    for (const filename of readdirSync(routeDirectory).filter((name) => name.endsWith(".tsx"))) {
      const source = readFileSync(resolve(routeDirectory, filename), "utf8");
      const lineCount = source.split(/\r?\n/).length;
      expect(lineCount, `${filename} has ${lineCount} lines`).toBeLessThanOrEqual(400);
    }
  });

  it("has a file route for every visible registry entry", () => {
    const routeDirectory = resolve(process.cwd(), "src/routes");
    const fileRoutes = new Set(
      readdirSync(routeDirectory)
        .filter((name) => name.endsWith(".tsx"))
        .map(
          (filename) =>
            readFileSync(resolve(routeDirectory, filename), "utf8").match(
              /createFileRoute\("([^"]+)"\)/,
            )?.[1],
        )
        .filter((route): route is string => Boolean(route))
        .map((route) => (route.replace(/^\/_app(?=\/|$)/, "") || "/").split("?")[0]),
    );
    const hasRegistryFallback = fileRoutes.has("/$");
    for (const entry of registryEntries) {
      expect(
        fileRoutes.has(entry.route.split("?")[0]) || hasRegistryFallback,
        `${entry.id} points to ${entry.route} without a direct route or registry fallback`,
      ).toBe(true);
    }
  });

  it("references permissions that are present in the numbered backend migrations", () => {
    const migrationsDirectory = resolve(process.cwd(), "backend/migrations");
    const migrationSql = readdirSync(migrationsDirectory)
      .filter((name) => /^\d+.*\.sql$/.test(name))
      .map((name) => readFileSync(resolve(migrationsDirectory, name), "utf8"))
      .join("\n");
    const scopedMigration = readFileSync(
      resolve(migrationsDirectory, "146_canonical_scope_permissions.sql"),
      "utf8",
    );
    expect(scopedMigration).toContain("module_id || '.' || replace(registry.entry_id, '-', '_')");
    expect(scopedMigration).toContain("ARRAY['view']::TEXT[] || registry.actions");
    for (const entry of registryEntries) {
      expect(
        scopedMigration,
        `Missing scoped permission mapping for ${entry.moduleId}.${entry.id}`,
      ).toContain(`('${entry.moduleId}', '${entry.id}',`);
    }
    const crossLinkPermissions = moduleRegistry.flatMap((module) =>
      (module.crossLinks ?? []).flatMap((link) => link.permissionCodes),
    );
    const generatedPermissions = new Set(
      registryEntries.flatMap((entry) => [
        ...entry.permissions.viewCodes,
        ...entry.permissions.actionCodes.filter((code) =>
          code.startsWith(`${entry.moduleId}.${entry.id.replace(/-/g, "_")}.`),
        ),
      ]),
    );
    for (const permission of new Set(crossLinkPermissions)) {
      if (generatedPermissions.has(permission)) continue;
      expect(
        registryEntries.some((entry) =>
          [...entry.permissions.viewCodes, ...entry.permissions.actionCodes].includes(permission),
        ),
        `Cross-link points to an unregistered permission: ${permission}`,
      ).toBe(true);
    }
    expect(migrationSql).toContain("JOIN canonical_role_scopes scope");
    expect(scopedMigration).toContain("SELECT role.company_id, role.id, permission.id");
    expect(scopedMigration).toContain("scoped_view.id");
  });

  it("keeps role templates on their intended canonical view tree", () => {
    const idsFor = (moduleId: string) =>
      registryEntries.filter((entry) => entry.moduleId === moduleId).map((entry) => entry.id);
    const allIds = registryEntries.map((entry) => entry.id);
    const expectedEntries: Record<string, string[]> = {
      Owner: allIds,
      "Sales Representative": [
        "pos",
        "customer-relationship-management",
        "sales-orders",
        "delivery-management",
        "receivables",
        "pricing-and-discounts",
        "sales-targets-and-commission",
        "sales-reports",
        "inventory-master",
      ],
      Cashier: ["pos", "receivables"],
      "Sales Manager": [...idsFor("sales"), ...idsFor("inventory"), "financial-reporting"],
      Storekeeper: [...idsFor("inventory"), "purchase-requisitions"],
      "Procurement Officer": [...idsFor("inventory"), ...idsFor("procurement")],
      Accountant: [
        ...idsFor("sales"),
        ...idsFor("inventory"),
        ...idsFor("finance"),
        ...idsFor("procurement"),
      ],
      "Finance Manager": allIds,
      "HR Officer": ["expenses", ...idsFor("hr")],
      Employee: ["employee-self-service"],
      Auditor: allIds,
    };
    const expectedModules: Record<string, string[]> = {
      Owner: ["sales", "inventory", "finance", "procurement", "hr", "platform"],
      "Sales Representative": ["sales", "inventory", "finance"],
      Cashier: ["sales", "finance"],
      "Sales Manager": ["sales", "inventory", "finance", "procurement"],
      Storekeeper: ["inventory", "procurement"],
      "Procurement Officer": ["inventory", "procurement"],
      Accountant: ["sales", "inventory", "finance", "procurement"],
      "Finance Manager": ["sales", "inventory", "finance", "procurement", "hr", "platform"],
      "HR Officer": ["finance", "hr"],
      Employee: ["hr"],
      Auditor: ["sales", "inventory", "finance", "procurement", "hr", "platform"],
    };

    for (const [role, ids] of Object.entries(expectedEntries)) {
      const permissions = ids.flatMap(
        (id) => registryEntries.find((entry) => entry.id === id)?.permissions.viewCodes ?? [],
      );
      const visible = visibleModulesForUser({ permissions } as never);
      expect(
        visible.map((module) => module.id),
        role,
      ).toEqual(expectedModules[role]);
      expect(
        visible.flatMap((module) => module.entries.map((entry) => entry.id)),
        `${role} visible sub-modules`,
      ).toEqual(ids);
    }

    const migration = readFileSync(
      resolve(process.cwd(), "backend/migrations/146_canonical_scope_permissions.sql"),
      "utf8",
    );
    expect(migration).toContain("JOIN canonical_role_scopes scope");
    expect(migration).toContain("scope.role_description = role.description");
    expect(migration).toContain(
      "permission.code = registry.module_id || '.' || replace(registry.entry_id, '-', '_') || '.view'",
    );
  });
  it("maps legacy view grants without inventing action grants", () => {
    const migration = readFileSync(
      resolve(process.cwd(), "backend/migrations/146_canonical_scope_permissions.sql"),
      "utf8",
    );
    expect(migration).toContain("previous.code = ANY(registry.legacy_scoped_codes)");
    expect(migration).toContain("previous.code = registry.legacy_module_code");
    expect(migration).toContain("scoped_view.id");
    expect(migration).toContain("'procurement.view'");
    expect(migration).not.toContain(
      "('inventory', 'inventory-master', ARRAY['create'], ARRAY['procurement.view']",
    );
    expect(migration).not.toContain("|| '.approve'");
    expect(migration).not.toMatch(/\bDELETE\s+FROM\s+erp_role_permissions/i);
  });
});
