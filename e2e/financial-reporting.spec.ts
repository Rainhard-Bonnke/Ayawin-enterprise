import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-finance-manager",
  email: "finance.manager@example.test",
  username: "finance.manager",
  role_name: "Finance Manager",
  permissions: withRegistryPermissions("Finance Manager", ["finance.view"]),
};

const token = `test.${Buffer.from(JSON.stringify({
  sub: user.id,
  email: user.email,
  role_name: user.role_name,
  permissions: user.permissions,
  exp: Math.floor(Date.now() / 1000) + 3600,
})).toString("base64url")}.signature`;

test("Finance Manager filters, compares, drills into and exports financial reports", async ({ page }, testInfo) => {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/finance/fiscal-periods") return route.fulfill({ json: [
      { id: "period-2025", name: "FY 2025", code: "FY25", status: "closed", start_date: "2025-01-01", end_date: "2025-12-31" },
      { id: "period-2026", name: "FY 2026", code: "FY26", status: "open", start_date: "2026-01-01", end_date: "2026-12-31" },
    ] });
    if (path === "/finance/reports/trial-balance") return route.fulfill({ json: { lines: [{ account_code: "4000", account_name: "Sales revenue", period_credit: 1000, period_debit: 0 }, { account_code: "5000", account_name: "Operating expense", period_debit: 400, period_credit: 0 }], totals: { period_debit: 400, period_credit: 1000 } } });
    if (path === "/finance/reports/profit-loss") {
      const prior = url.searchParams.get("fiscal_period_id") === "period-2025";
      return route.fulfill({ json: { lines: [
        { account_code: "4000", account_name: "Sales revenue", account_type: "income", amount: prior ? 800 : 1000 },
        { account_code: "5000", account_name: "Operating expense", account_type: "expense", amount: prior ? -350 : -400 },
      ], net_profit: prior ? 450 : 600 } });
    }
    if (path === "/finance/reports/balance-sheet") return route.fulfill({ json: [{ account_code: "1000", account_name: "Cash", account_type: "asset", balance: 900 }] });
    if (path === "/finance/reports/cash-flow") return route.fulfill({ json: { operating: 600, investing: 0, financing: 0, net_movement: 600, opening_cash: 300, closing_cash: 900, reconciliation_variance: 0, lines: [{ activity: "operating", amount: 600 }] } });
    if (path === "/finance/fiscal-periods/period-2026/close-checklist") return route.fulfill({ json: {
      period_id: "period-2026",
      period_name: "FY 2026",
      start_date: "2026-01-01",
      end_date: "2026-12-31",
      status: "open",
      ready_to_close: false,
      blockers: [{ code: "trial_balance_difference", label: "Trial balance difference", count: 1, amount: 600 }],
      checks: [
        { code: "trial_balance_difference", label: "Trial balance difference", count: 1, amount: 600, blocked: true },
        { code: "unposted_journals", label: "Unposted journals", count: 0, blocked: false },
      ],
    } });
    if (path === "/tax/returns") return route.fulfill({ json: [
      { period_id: "period-2026", status: "locked", filing_status: "working_paper_only" },
    ] });
    if (path === "/assets") return route.fulfill({ json: [
      { id: "asset-1", asset_code: "TRUCK-01", name: "Delivery truck", category: "Vehicles", acquisition_date: "2025-01-01", acquisition_cost: 100000, residual_value: 10000, useful_life_months: 60, location: "Nairobi", serial_number: "SN-1", status: "active", notes: "" },
      { id: "asset-2", asset_code: "FORK-01", name: "Forklift", category: "Warehouse Equipment", acquisition_date: "2025-01-01", acquisition_cost: 50000, residual_value: 5000, useful_life_months: 60, location: "Nairobi", serial_number: "SN-2", status: "active", notes: "" },
      { id: "asset-3", asset_code: "VAN-OLD", name: "Retired van", category: "Vehicles", acquisition_date: "2020-01-01", acquisition_cost: 40000, residual_value: 0, useful_life_months: 60, location: "Nairobi", serial_number: "SN-3", status: "disposed", notes: "" },
    ] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  const restoredSession = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/auth/me"),
  );
  await page.goto("/login");
  await restoredSession;
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("button", { name: "Finance and Accounting" }).click();
  const financialReportingLink = page.getByRole("link", { name: "Financial Reporting" });
  await expect(page.getByRole("button", { name: "Finance and Accounting" })).toBeVisible();
  await expect(financialReportingLink).toBeVisible();
  await financialReportingLink.click();
  await expect(page.getByRole("heading", { name: "Financial Reporting" })).toBeVisible();
  await expect(page.getByText(/Comparative period: FY 2025/)).toBeVisible();
  await expect(page.getByText("Review needed")).toBeVisible();
  await expect(page.getByText("Locked · working paper only")).toBeVisible();
  await expect(page.getByText("1 blocking check")).toBeVisible();
  await expect(page.getByText("8/10 complete")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("financial-reporting-readiness.png"), fullPage: true });
  await page.getByRole("combobox", { name: "Filter profit and loss accounts" }).click();
  await page.getByRole("option", { name: "Income" }).click();
  await expect(page.getByTestId("profit-loss-detail").getByRole("link", { name: "Sales revenue" })).toBeVisible();
  await expect(page.getByTestId("profit-loss-detail").getByText("Operating expense")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Sales revenue" })).toHaveAttribute("href", "/accounting?tab=ledger&q=4000");
  const accessibility = await new AxeBuilder({ page }).include(".anchor-workspace").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export statements" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("financial-reporting.xlsx");

  await page.goto("/fixed-assets");
  await expect(page.getByRole("heading", { name: "Fixed Assets" })).toBeVisible();
  await expect(page.getByText("Active in the register")).toBeVisible();
  await page.getByRole("textbox", { name: "Search fixed assets" }).fill("TRUCK-01");
  await expect(page.getByText("Vehicles", { exact: true })).toBeVisible();
  await expect(page.getByText("Warehouse Equipment", { exact: true })).toHaveCount(0);
  const assetDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export filtered" }).click();
  expect((await assetDownloadPromise).suggestedFilename()).toBe("fixed-assets.xlsx");
  await page.screenshot({ path: testInfo.outputPath("fixed-assets-filtered.png"), fullPage: true });
});
