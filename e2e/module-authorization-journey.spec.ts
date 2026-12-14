import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { registryEntries } from "../src/config/modules";
import { withRegistryPermissions } from "./registry-permissions";

const rolePermissions: Record<string, string[]> = Object.fromEntries(
  [
    "Owner",
    "Sales Representative",
    "Cashier",
    "Sales Manager",
    "Storekeeper",
    "Procurement Officer",
    "Accountant",
    "Finance Manager",
    "HR Officer",
    "Employee",
    "Auditor",
  ].map((role) => [role, withRegistryPermissions(role, role === "Employee" ? ["hr.self.view"] : [])]),
);

function makeUser(role: string, permissions: string[]) {
  return {
    id: `uat-${role.toLowerCase().replace(/\s+/g, "-")}`,
    email: `${role.toLowerCase().replace(/\s+/g, ".")}@example.test`,
    username: role.toLowerCase().replace(/\s+/g, "."),
    role_name: role,
    permissions,
  };
}

function workspaceBatches(entries: typeof registryEntries, size: number) {
  return Array.from({ length: Math.ceil(entries.length / size) }, (_, index) =>
    entries.slice(index * size, (index + 1) * size),
  );
}

async function mockApiAndSignIn(page: Page, user: ReturnType<typeof makeUser>) {
  const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
  const apiRequests: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    apiRequests.push(`${request.method()} ${path}`);
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/me") return route.fulfill({ json: {} });
    if (
      [
        "/hr/me/attendance",
        "/hr/me/leave-types",
        "/hr/me/leave-applications",
        "/hr/me/leave-balances",
        "/hr/me/payslips",
        "/hr/me/claims",
        "/hr/me/profile-change-requests",
        "/hr/recruitment/requisitions",
        "/hr/recruitment/vacancies",
        "/hr/recruitment/candidates",
        "/master/warehouses",
        "/platform/org/grades",
        "/platform/org/cost-centres",
        "/platform/imports/jobs",
        "/platform/reminders",
        "/platform/documents",
      ].includes(path)
    )
      return route.fulfill({ json: [] });
    if (path === "/sales/promotions") return route.fulfill({ json: [] });
    if (path === "/sales/price-lists") return route.fulfill({ json: [] });
    if (path === "/payroll/runs") return route.fulfill({ json: [] });
    if (path === "/sales/receivables/aging")
      return route.fulfill({ json: { rows: [], totals: {}, as_of: "2026-11-20" } });
    if (
      [
        "/sales/receivables/collection-activities",
        "/sales/receivables/receipts",
        "/sales/receivables/collectors",
        "/sales/receivables/dunning-schedules",
      ].includes(path)
    ) return route.fulfill({ json: [] });
    if (path === "/tax/withholding/categories") return route.fulfill({ json: [] });
    if (path === "/tax/withholding/obligations") return route.fulfill({ json: [] });
    if (path === "/expenses/categories") return route.fulfill({ json: [] });
    if (path === "/assets") return route.fulfill({ json: [] });
    if (path === "/master/chart-of-accounts" || path === "/finance/bank-accounts")
      return route.fulfill({ json: [] });
    if (
      [
        "/currencies",
        "/currencies/exchange-rates",
        "/currencies/fx-accounting-policies",
        "/currencies/fx-revaluations",
        "/finance/fiscal-periods",
      ].includes(path)
    )
      return route.fulfill({ json: [] });
    if (["/reports/library", "/reports/kpis", "/crm/sales-representatives"].includes(path))
      return route.fulfill({ json: [] });
    if (path === "/reports/sales-performance") return route.fulfill({ json: { rows: [] } });
    if (path === "/procurement/supplier-return-credits/setup")
      return route.fulfill({ json: { claims: [], bills: [], sourceLines: [], accounts: [] } });
    if (path === "/procurement/supplier-return-credits") return route.fulfill({ json: [] });
    if (path === "/finance/bank-accounts" || path === "/finance/bank-reconciliations")
      return route.fulfill({ json: [] });
    if (path === "/finance/cash-book") return route.fulfill({ json: { lines: [], accounts: [] } });
    if (path === "/finance/budget-forecast")
      return route.fulfill({
        json: {
          metrics: { total_budget: 0, total_actual: 0, total_forecast: 0, variance: 0 },
          filters: {},
          assumptions: [],
          lines: [],
        },
      });
    if (path === "/inventory/quarantine/setup")
      return route.fulfill({ json: { vendors: [], accounts: [] } });
    if (
      path === "/platform/approvals/requests" ||
      path.startsWith("/inventory/reorder-alerts") ||
      path.startsWith("/inventory/stock") ||
      path.startsWith("/inventory/lots") ||
      path.startsWith("/inventory/adjustment-journals") ||
      path.startsWith("/inventory/transfers") ||
      path.startsWith("/inventory/movements") ||
      path.startsWith("/inventory/reorder-suggestions") ||
      path.startsWith("/inventory/fleet/") ||
      path.startsWith("/inventory/material-requisitions") ||
      path.startsWith("/inventory/material-issues") ||
      path.startsWith("/inventory/material-returns") ||
      path.startsWith("/inventory/quarantine") ||
      path.startsWith("/intelligence/inventory/findings") ||
      path.startsWith("/sales/routes/closures")
    )
      return route.fulfill({ json: [] });
    if (["/crm/opportunities", "/crm/activities"].includes(path))
      return route.fulfill({ json: [] });
    if (path === "/reports/dashboard/summary")
      return route.fulfill({
        json: {
          kpis: {},
          monthlyRevenue: [],
          topProducts: [],
          salesByCategory: [],
          alerts: [],
          recentTransactions: [],
        },
      });
    if (path.startsWith("/platform/integrations/exceptions"))
      return route.fulfill({ json: { exceptions: [] } });
    if (path.startsWith("/inventory/valuation-reconciliation"))
      return route.fulfill({
        json: {
          as_of: "2026-11-18",
          inventory_account: "Inventory",
          stock_value: 0,
          gl_value: 0,
          variance: 0,
          items: [],
          unposted_movement_types: [],
        },
      });
    if (path.endsWith("/summary"))
      return route.fulfill({
        json: { summary: [], obligations: [], deadlines: [], followUps: [], rows: [], totals: {} },
      });
    if (path === "/hr/leave-applications") return route.fulfill({ json: [] });
    if (path === "/hr/attendance") return route.fulfill({ json: [] });
    if (
      [
        "/users",
        "/roles",
        "/roles/permissions",
        "/users/security/ip-whitelist",
        "/users/security/sessions",
      ].includes(path)
    )
      return route.fulfill({ json: [] });
    return route.fulfill({
      json: { data: [], rows: [], items: [], results: [], templates: [], total: 0 },
    });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("main", { name: "Workspace" })).toBeVisible();
  if (await page.getByRole("heading", { name: "Something went wrong" }).count()) {
    throw new Error(`Dashboard crashed after sign-in; API calls: ${apiRequests.join(", ")}`);
  }
  await expect(page.getByRole("button", { name: "Sign out" }).first()).toBeVisible();
  return apiRequests;
}

for (const [role, permissions] of Object.entries(rolePermissions)) {
  const user = makeUser(role, permissions);
  const visibleEntries = registryEntries.filter((entry) =>
    entry.permissions.viewCodes.some((permission) => permissions.includes(permission)),
  );
  const batches = workspaceBatches(visibleEntries, 6);

  batches.forEach((entries, batchIndex) => {
    test(`${role} opens authorized registry workspaces (${batchIndex + 1}/${batches.length})`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const browserErrors: string[] = [];
      const forbiddenResponses: string[] = [];
      page.on("pageerror", (error) => browserErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") browserErrors.push(message.text());
      });
      page.on("response", (response) => {
        if (response.status() === 403 || response.status() === 404) {
          forbiddenResponses.push(`${response.status()} ${response.url()}`);
        }
      });
      const apiRequests = await mockApiAndSignIn(page, user);

      for (const entry of entries) {
        await page.goto(entry.route);
        const acceptedUrl =
          entry.route === "/import"
            ? /\/master-data\?tab=import$/
            : new RegExp(`${entry.route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
        await expect(page).toHaveURL(
          acceptedUrl,
        );
        const workspace = page.getByRole("main", { name: "Workspace" });
        await expect(
          workspace,
          `${role} ${entry.route} did not render a workspace; recent API calls: ${apiRequests.slice(-12).join(", ")}`,
        ).toBeVisible();
        if (await page.getByRole("heading", { name: "Something went wrong" }).count()) {
          throw new Error(
            `${role} ${entry.route} crashed; recent API calls: ${apiRequests.slice(-12).join(", ")}`,
          );
        }
        await expect(page.getByRole("alert")).toHaveCount(0);
        const workspaceText = await workspace.innerText({ timeout: 5000 });
        expect(workspaceText.trim().length, `${role} ${entry.route} rendered blank`).toBeGreaterThan(
          10,
        );
        const accessibility = await new AxeBuilder({ page })
          .include('main[aria-label="Workspace"]')
          .analyze();
        expect(
          accessibility.violations.map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} ${node.failureSummary ?? ""}`).join(", ")}`,
          ),
          `${role} ${entry.route} accessibility violations`,
        ).toEqual([]);
      }

      expect(forbiddenResponses, `${role} received a forbidden or missing response`).toEqual([]);
      expect(browserErrors, `${role} produced browser errors`).toEqual([]);
    });
  });
}
