import { registryEntries } from "../src/config/modules";

const entriesFor = (moduleId: string) =>
  registryEntries.filter((entry) => entry.moduleId === moduleId).map((entry) => entry.id);
const allEntryIds = registryEntries.map((entry) => entry.id);
const templateEntryScopes: Record<string, string[]> = {
  Owner: allEntryIds,
  "Sales Representative": [
    "pos",
    "crm",
    "crm-leads",
    "crm-opportunities",
    "crm-quotations",
    "customers",
    "crm-complaints",
    "sales-orders",
    "delivery-management",
    "pick-lists",
    "dispatch",
    "delivery",
    "route-closures",
    "driver-stock",
    "pricing",
    "price-lists",
    "promotions",
    "discount-approvals",
    "sales-targets",
    "sales-reports",
    "item-master",
    "accounts-receivable",
  ],
  Cashier: ["pos", "accounts-receivable"],
  "Sales Manager": [...entriesFor("sales"), ...entriesFor("inventory"), "financial-reporting"],
  Storekeeper: [...entriesFor("inventory"), "purchase-requisitions"],
  "Procurement Officer": [...entriesFor("inventory"), ...entriesFor("procurement")],
  Accountant: [
    ...entriesFor("sales"),
    ...entriesFor("inventory"),
    ...entriesFor("finance"),
    ...entriesFor("procurement"),
  ],
  "Finance Manager": allEntryIds,
  "HR Officer": ["expenses", ...entriesFor("hr")],
  Employee: [],
  Auditor: allEntryIds,
};

const legacyModuleViews: Record<string, { moduleId: string; exclude?: string[] }> = {
  "sales.view": { moduleId: "sales" },
  "inventory.view": { moduleId: "inventory" },
  "procurement.view": { moduleId: "procurement" },
  "finance.view": { moduleId: "finance", exclude: ["payroll-accounting"] },
  "hr.view": {
    moduleId: "hr",
    exclude: ["payroll", "performance", "discipline-compliance", "benefits-claims"],
  },
};

const legacyEntryViews: Record<string, string[]> = {
  "finance.ap.view": [
    "accounts-payable",
    "supplier-bills",
    "supplier-payments",
    "withholding-tax",
    "supplier-credit-notes",
  ],
  "master_data.view": ["master-data"],
  "users.view": ["users"],
  "audit.view": ["audit-logs"],
  "approvals.view": ["approvals-inbox"],
  "documents.view": ["documents"],
  "fleet.view": ["delivery", "route-closures", "driver-stock"],
};

export function withRegistryPermissions(role: string, permissions: string[]) {
  const entryIds = new Set(templateEntryScopes[role] ?? []);
  if (!templateEntryScopes[role]) {
    for (const permission of permissions) {
      const moduleView = legacyModuleViews[permission];
      if (moduleView) {
        registryEntries
          .filter(
            (entry) =>
              entry.moduleId === moduleView.moduleId &&
              !moduleView.exclude?.includes(entry.id),
          )
          .forEach((entry) => entryIds.add(entry.id));
      }
      legacyEntryViews[permission]?.forEach((id) => entryIds.add(id));
      if (permission === "foundation.view") {
        registryEntries
          .filter((entry) => entry.moduleId === "platform" && !["users", "audit-logs", "integrations", "etims-integration", "mpesa-integration", "notifications-integration", "import"].includes(entry.id))
          .forEach((entry) => entryIds.add(entry.id));
      }
      if (permission === "reports.view") {
        registryEntries
          .filter((entry) => entry.id.endsWith("-reports"))
          .forEach((entry) => entryIds.add(entry.id));
      }
    }
  }

  const scopedViews = registryEntries
    .filter((entry) => entryIds.has(entry.id))
    .flatMap((entry) => entry.permissions.viewCodes);
  return [...new Set([...permissions, ...scopedViews])];
}
