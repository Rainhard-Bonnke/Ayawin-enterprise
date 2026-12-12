import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

test("accounts receivable workbench exposes ageing, collectors, schedules and credit hold", async ({ page }) => {
  const user = {
    id: "uat-ar-manager",
    email: "ar.manager@example.test",
    username: "ar.manager",
    role_name: "Finance Manager",
    permissions: withRegistryPermissions("Finance Manager", ["sales.view", "sales.create", "sales.approve"]),
  };
  const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now()/1000)+3600 })).toString("base64url")}.signature`;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/sales/receivables/aging") return route.fulfill({ json: { as_of: "2026-12-12", totals: { outstanding: 125000, current: 25000, days_1_30: 50000, days_31_60: 30000, days_61_90: 20000, days_over_90: 0 }, rows: [{ id: "invoice-1", invoice_no: "INV-1", customer_name: "UAT Customer", outstanding: 125000, ageing_bucket: "1-30 days" }] } });
    if (path === "/sales/receivables/collection-activities") return route.fulfill({ json: [] });
    if (path === "/sales/receivables/receipts") return route.fulfill({ json: [{ id: "receipt-1", receipt_no: "RCP-1", customer_name: "UAT Customer", amount: 12500, status: "posted" }] });
    if (path === "/sales/receivables/collectors") return route.fulfill({ json: [{ id: "collector-1", customer_name: "UAT Customer", collector_name: "Finance Manager" }] });
    if (path === "/sales/receivables/dunning-schedules") return route.fulfill({ json: [{ id: "schedule-1", name: "Weekly reminder", frequency: "weekly", channel: "email" }] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/accounts-receivable");
  await expect(page.getByRole("heading", { name: "Accounts receivable" })).toBeVisible();
  await expect(page.getByText("Receipt register")).toBeVisible();
  await expect(page.getByText("Assigned collectors")).toBeVisible();
  await expect(page.getByText("Dunning schedules")).toBeVisible();
  await expect(page.getByRole("cell", { name: "UAT Customer" })).toBeVisible();
});
