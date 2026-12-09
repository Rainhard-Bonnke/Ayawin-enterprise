import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { moduleRegistry, registryEntries, systemRoutes } from "./modules";
import {
  canAccessPath,
  isRegistryRouteActive,
  registryEntryForUrl,
  searchVisibleModules,
  visibleModulesForUser,
} from "@/lib/rbac";

describe("module registry", () => {
  it("groups view and action codes under each entry's permissions", () => {
    const inventory = registryEntries.find((entry) => entry.id === "stock-adjustments");

    expect(inventory?.permissions.viewCodes).toEqual(["inventory.view"]);
    expect(inventory?.permissions.actionCodes).toEqual(["inventory.adjust", "inventory.approve"]);
  });

  it("includes multi-currency in Finance and grants the finance viewer access", () => {
    const multiCurrency = registryEntries.find((entry) => entry.route === "/multi-currency");

    expect(multiCurrency?.moduleId).toBe("finance");
    expect(multiCurrency?.permissions.viewCodes).toContain("finance.view");
    expect(canAccessPath({ permissions: ["finance.view"] } as never, "/multi-currency")).toBe(true);
  });

  it("gives Accounts Payable a Finance-specific view and action permission set", () => {
    const accountsPayable = registryEntries.find((entry) => entry.route === "/accounts-payable");
    expect(accountsPayable?.moduleId).toBe("finance");
    expect(accountsPayable?.permissions.viewCodes).toEqual(["finance.ap.view"]);
    expect(accountsPayable?.permissions.actionCodes).toEqual([
      "finance.ap.create",
      "finance.ap.approve",
    ]);
    expect(canAccessPath({ permissions: ["finance.ap.view"] } as never, "/accounts-payable")).toBe(
      true,
    );
    expect(canAccessPath({ permissions: ["finance.view"] } as never, "/accounts-payable")).toBe(
      false,
    );
  });

  it("gives Material Requisitions Inventory create and approve permissions", () => {
    const requisitions = registryEntries.find((entry) => entry.id === "material-requisitions");
    expect(requisitions?.moduleId).toBe("inventory");
    expect(requisitions?.permissions.viewCodes).toEqual(["inventory.view"]);
    expect(requisitions?.permissions.actionCodes).toEqual([
      "inventory.material_requisition.create",
      "inventory.material_requisition.approve",
    ]);
  });

  it("uses a nested canonical route for CRM leads", () => {
    const crm = registryEntries.find((entry) => entry.id === "crm");
    const leads = registryEntries.find((entry) => entry.id === "crm-leads");
    expect(crm?.route).toBe("/sales/crm");
    expect(leads?.route).toBe("/sales/crm/leads");
    expect(canAccessPath({ permissions: ["sales.view"] } as never, "/sales/crm/leads")).toBe(true);
  });

  it("uses validated URL tabs as distinct deep links for HR workspaces", () => {
    expect(registryEntryForUrl("/hr?tab=attendance")?.id).toBe("attendance-time");
    expect(registryEntryForUrl("/hr?tab=leave")?.id).toBe("leave");
    expect(isRegistryRouteActive("/hr?tab=attendance", "/hr?tab=attendance")).toBe(true);
    expect(isRegistryRouteActive("/hr?tab=attendance", "/hr?tab=leave")).toBe(false);
    expect(isRegistryRouteActive("/hr", "/hr?tab=attendance")).toBe(false);
    expect(canAccessPath({ permissions: ["hr.view"] } as never, "/hr?tab=leave")).toBe(true);
  });

  it("allows planned workspaces through their registered action permission", () => {
    expect(
      canAccessPath({ permissions: ["hr.recruitment.manage"] } as never, "/hr/recruitment"),
    ).toBe(true);
  });

  it("allows action-only direct routes without exposing view-only navigation", () => {
    const salesRep = { permissions: ["sales.order.create"] } as never;
    expect(canAccessPath(salesRep, "/")).toBe(true);
    expect(canAccessPath(salesRep, "/sales")).toBe(true);
    expect(visibleModulesForUser(salesRep)).toEqual([]);
  });

  it("searches only permitted workspaces and retains their parent navigation", () => {
    const user = { permissions: ["fleet.view"] } as never;
    const results = searchVisibleModules(user, "driver");
    expect(results.flatMap((module) => module.entries.map((entry) => entry.id))).toEqual([
      "delivery-management",
      "driver-stock",
    ]);
    expect(searchVisibleModules(user, "accounts receivable")).toEqual([]);
  });

  it("has unique canonical routes and titles", () => {
    expect(new Set(registryEntries.map((entry) => entry.route)).size).toBe(registryEntries.length);
    expect(new Set(registryEntries.map((entry) => entry.title)).size).toBe(registryEntries.length);
  });

  it("places delivery under Sales and fixed assets under Finance", () => {
    expect(registryEntries.find((entry) => entry.route === "/delivery")?.moduleId).toBe("sales");
    expect(registryEntries.find((entry) => entry.route === "/fixed-assets")?.moduleId).toBe(
      "finance",
    );
    expect(moduleRegistry.map((module) => module.title)).toContain("Human Resource");
  });

  it("matches the Round 4 module tree and nested workspaces", () => {
    const tree = (moduleId: string) => {
      const entries = moduleRegistry.find((module) => module.id === moduleId)?.entries ?? [];
      return entries
        .filter((entry) => !entry.parentId)
        .map((parent) => [
          parent.id,
          entries.filter((entry) => entry.parentId === parent.id).map((entry) => entry.id),
        ]);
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
      ["sales-dashboard", []],
      ["pos", []],
      ["crm", ["crm-leads", "crm-opportunities", "crm-quotations", "customers", "crm-complaints"]],
      ["sales-orders", []],
      ["invoices", []],
      [
        "delivery-management",
        ["pick-lists", "dispatch", "delivery", "route-closures", "driver-stock"],
      ],
      ["sales-returns", []],
      ["pricing", ["price-lists", "promotions", "discount-approvals"]],
      ["sales-targets", []],
      ["sales-reports", []],
    ]);
    expect(tree("inventory")).toEqual([
      ["item-master", []],
      ["stock-receiving", ["goods-received", "receiving-inspection", "landed-costs"]],
      ["stock-transfers", []],
      ["stock-taking", ["stock-sheets", "stock-counts", "stock-adjustments"]],
      ["expiry-lots", ["lots-expiry", "quarantine"]],
      ["replenishment", ["reorder-alerts", "replenishment-suggestions"]],
      ["valuation", []],
      ["inventory-returns", []],
      ["material-requisitions", ["material-issues", "material-returns"]],
      ["inventory-reports", ["stock-analysis", "stock-movements"]],
    ]);
    expect(tree("finance")).toEqual([
      [
        "general-ledger",
        ["chart-of-accounts", "journals", "opening-balances", "period-close", "branch-dimensions"],
      ],
      ["accounts-receivable", []],
      [
        "accounts-payable",
        ["supplier-bills", "supplier-payments", "withholding-tax", "supplier-credit-notes"],
      ],
      [
        "cash-bank",
        [
          "bank-accounts",
          "cash-book",
          "petty-cash",
          "cheques",
          "bank-transfers",
          "bank-reconciliation",
        ],
      ],
      ["budget-forecasting", []],
      ["fixed-assets", ["assets", "depreciation", "asset-disposals"]],
      ["tax", ["vat", "withholding-tax-management", "etims", "tax-calendar"]],
      ["expenses", []],
      ["payroll-accounting", []],
      ["financial-reporting", []],
      ["multi-currency", []],
    ]);
    expect(tree("procurement")).toEqual([
      ["suppliers", []],
      ["purchase-requisitions", []],
      ["rfq", []],
      ["purchase-orders", ["purchase-order-amendments"]],
      ["procurement-approvals", []],
      ["contracts-tenders", ["contracts", "tenders"]],
      ["cost-allocation", []],
      ["procurement-reports", []],
    ]);
    expect(tree("hr")).toEqual([
      ["organization-structure", []],
      ["employees", []],
      ["recruitment", []],
      ["attendance-time", []],
      ["leave", []],
      ["payroll", []],
      ["performance", []],
      ["training-development", []],
      ["discipline-compliance", []],
      ["benefits-claims", []],
      ["hr-reports", []],
    ]);
    expect(tree("platform")).toEqual([
      ["approvals-inbox", []],
      ["documents", []],
      ["master-data", []],
      ["users", []],
      ["audit-logs", []],
      ["integrations", ["etims-integration", "mpesa-integration", "notifications-integration"]],
      ["import", []],
      ["settings", []],
    ]);
    expect(moduleRegistry.find((module) => module.id === "sales")?.crossLinks).toMatchObject([
      { id: "sales-receivables", title: "Receivables", route: "/accounts-receivable" },
    ]);
    expect(moduleRegistry.find((module) => module.id === "inventory")?.crossLinks).toMatchObject([
      { id: "inventory-overview", title: "Inventory Overview", route: "/inventory" },
    ]);
    expect(moduleRegistry.find((module) => module.id === "finance")?.crossLinks).toMatchObject([
      { id: "finance-audit-compliance", title: "Audit and Compliance", route: "/audit-logs" },
      { id: "finance-reports", title: "Reports", route: "/reports" },
    ]);
    expect(moduleRegistry.find((module) => module.id === "procurement")?.crossLinks).toMatchObject([
      { id: "procurement-goods-received", title: "Goods Received", route: "/goods-received" },
      { id: "supplier-invoices", title: "Supplier Invoices", route: "/accounts-payable" },
      { id: "purchase-returns", title: "Purchase Returns", route: "/supplier-credit-notes" },
    ]);
    expect(moduleRegistry.find((module) => module.id === "hr")?.crossLinks).toMatchObject([
      { id: "employee-self-service", title: "Employee Self-Service", route: "/my-work" },
    ]);
  });

  it("nests Fleet workspaces under Delivery Management without requiring sales.view", () => {
    const salesModule = visibleModulesForUser({ permissions: ["fleet.view"] } as never).find(
      (module) => module.id === "sales",
    );
    expect(salesModule?.entries.map((entry) => entry.id)).toEqual([
      "delivery-management",
      "delivery",
      "route-closures",
      "driver-stock",
    ]);
    expect(canAccessPath({ permissions: ["fleet.view"] } as never, "/delivery")).toBe(true);
  });

  it("registers every application file route or marks it as a system route", () => {
    const routeDirectory = resolve(process.cwd(), "src/routes");
    const registeredPaths = new Set([
      ...registryEntries.map((entry) => entry.route.split("?")[0]),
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
    const registryPermissions = registryEntries.flatMap((entry) => [
      ...entry.permissions.viewCodes,
      ...entry.permissions.actionCodes,
    ]);
    const crossLinkPermissions = moduleRegistry.flatMap((module) =>
      (module.crossLinks ?? []).flatMap((link) => link.permissionCodes),
    );
    for (const permission of new Set([...registryPermissions, ...crossLinkPermissions])) {
      expect(migrationSql, `Missing seeded permission: ${permission}`).toContain(`'${permission}'`);
    }
  });

  it("keeps the expected module tree for each seeded role template", () => {
    const rolePermissions: Record<string, string[]> = {
      Owner: ["*"],
      "Sales Representative": [
        "sales.view",
        "sales.create",
        "sales.order.create",
        "sales.invoice.create",
        "sales.delivery.post",
      ],
      Cashier: ["sales.view", "sales.invoice.create", "sales.receipt.create"],
      "Sales Manager": ["sales.view", "sales.order.approve", "sales.target.manage"],
      Storekeeper: [
        "inventory.view",
        "inventory.adjust",
        "inventory.material_requisition.create",
        "inventory.material_requisition.approve",
        "procurement.view",
        "finance.ap.view",
      ],
      "Procurement Officer": [
        "procurement.view",
        "procurement.create",
        "procurement.approve",
        "procurement.rfq.manage",
        "inventory.material_requisition.create",
        "inventory.material_requisition.approve",
        "finance.ap.view",
        "finance.ap.create",
      ],
      Accountant: [
        "finance.view",
        "finance.ap.view",
        "finance.ap.create",
        "sales.view",
        "reports.view",
      ],
      "Finance Manager": [
        "finance.view",
        "finance.ap.view",
        "finance.ap.create",
        "finance.ap.approve",
        "sales.view",
        "reports.view",
      ],
      "HR Officer": ["hr.view", "hr.recruitment.manage"],
      Employee: ["hr.self.view"],
      Auditor: [
        "sales.view",
        "inventory.view",
        "finance.view",
        "finance.ap.view",
        "procurement.view",
        "hr.view",
        "audit.view",
        "master_data.view",
        "users.view",
        "foundation.view",
      ],
    };
    const expectedModules: Record<string, string[]> = {
      Owner: ["sales", "inventory", "finance", "procurement", "hr", "platform"],
      "Sales Representative": ["sales"],
      Cashier: ["sales"],
      "Sales Manager": ["sales"],
      Storekeeper: ["inventory", "finance", "procurement"],
      "Procurement Officer": ["finance", "procurement"],
      Accountant: ["sales", "inventory", "finance", "procurement", "hr"],
      "Finance Manager": ["sales", "inventory", "finance", "procurement", "hr"],
      "HR Officer": ["hr"],
      Employee: [],
      Auditor: ["sales", "inventory", "finance", "procurement", "hr", "platform"],
    };
    const salesView = [
      "sales-dashboard",
      "pos",
      "crm",
      "crm-leads",
      "crm-opportunities",
      "crm-quotations",
      "customers",
      "crm-complaints",
      "sales-orders",
      "invoices",
      "delivery-management",
      "pick-lists",
      "dispatch",
      "delivery",
      "route-closures",
      "driver-stock",
      "sales-returns",
      "pricing",
      "price-lists",
      "promotions",
      "discount-approvals",
      "sales-targets",
      "sales-reports",
    ];
    const inventoryView = [
      "item-master",
      "stock-receiving",
      "goods-received",
      "receiving-inspection",
      "landed-costs",
      "stock-transfers",
      "stock-taking",
      "stock-sheets",
      "stock-counts",
      "stock-adjustments",
      "expiry-lots",
      "lots-expiry",
      "quarantine",
      "replenishment",
      "reorder-alerts",
      "replenishment-suggestions",
      "valuation",
      "inventory-returns",
      "material-requisitions",
      "material-issues",
      "material-returns",
      "inventory-reports",
      "stock-analysis",
      "stock-movements",
    ];
    const financeView = [
      "general-ledger",
      "chart-of-accounts",
      "journals",
      "opening-balances",
      "period-close",
      "branch-dimensions",
      "accounts-receivable",
      "accounts-payable",
      "supplier-bills",
      "supplier-payments",
      "withholding-tax",
      "supplier-credit-notes",
      "cash-bank",
      "bank-accounts",
      "cash-book",
      "petty-cash",
      "cheques",
      "bank-transfers",
      "bank-reconciliation",
      "budget-forecasting",
      "fixed-assets",
      "assets",
      "depreciation",
      "asset-disposals",
      "tax",
      "vat",
      "withholding-tax-management",
      "etims",
      "tax-calendar",
      "expenses",
      "payroll-accounting",
      "financial-reporting",
      "multi-currency",
    ];
    const accountsPayableView = [
      "accounts-payable",
      "supplier-bills",
      "supplier-payments",
      "withholding-tax",
      "supplier-credit-notes",
    ];
    const procurementView = [
      "suppliers",
      "purchase-requisitions",
      "rfq",
      "purchase-orders",
      "purchase-order-amendments",
      "procurement-approvals",
      "contracts-tenders",
      "contracts",
      "tenders",
      "cost-allocation",
      "procurement-reports",
    ];
    const hrView = [
      "organization-structure",
      "employees",
      "recruitment",
      "attendance-time",
      "leave",
      "payroll",
      "performance",
      "training-development",
      "discipline-compliance",
      "benefits-claims",
      "hr-reports",
    ];
    const platformView = [
      "approvals-inbox",
      "documents",
      "master-data",
      "users",
      "audit-logs",
      "integrations",
      "etims-integration",
      "mpesa-integration",
      "notifications-integration",
      "import",
      "settings",
    ];
    const expectedEntries: Record<string, Record<string, string[]>> = {
      Owner: {
        sales: salesView,
        inventory: inventoryView,
        finance: financeView,
        procurement: procurementView,
        hr: hrView,
        platform: platformView,
      },
      "Sales Representative": { sales: salesView },
      Cashier: { sales: salesView },
      "Sales Manager": { sales: salesView },
      Storekeeper: {
        inventory: inventoryView,
        finance: accountsPayableView,
        procurement: procurementView,
      },
      "Procurement Officer": { finance: accountsPayableView, procurement: procurementView },
      Accountant: {
        sales: salesView,
        inventory: ["inventory-reports"],
        finance: financeView,
        procurement: ["procurement-reports"],
        hr: ["hr-reports"],
      },
      "Finance Manager": {
        sales: salesView,
        inventory: ["inventory-reports"],
        finance: financeView,
        procurement: ["procurement-reports"],
        hr: ["hr-reports"],
      },
      "HR Officer": { hr: hrView },
      Employee: {},
      Auditor: {
        sales: salesView,
        inventory: inventoryView,
        finance: financeView,
        procurement: procurementView,
        hr: hrView,
        platform: platformView,
      },
    };

    for (const [role, permissions] of Object.entries(rolePermissions)) {
      const granted = permissions.includes("*")
        ? registryEntries.flatMap((entry) => [
            ...entry.permissions.viewCodes,
            ...entry.permissions.actionCodes,
          ])
        : permissions;
      const moduleIds = visibleModulesForUser({ permissions: granted } as never).map(
        (module) => module.id,
      );
      expect(moduleIds, role).toEqual(expectedModules[role]);
      const tree = Object.fromEntries(
        visibleModulesForUser({ permissions: granted } as never).map((module) => [
          module.id,
          module.entries.map((entry) => entry.id),
        ]),
      );
      expect(tree, `${role} registry tree`).toEqual(expectedEntries[role]);
    }
  });
});
