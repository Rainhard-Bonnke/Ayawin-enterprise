import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-sales-manager", email: "sales.manager@example.test", username: "sales.manager",
  role_name: "Sales Manager", permissions: withRegistryPermissions("Sales Manager", ["finance.view", "reports.view", "sales.view", "sales.target.manage"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("sales target and commission forms validate and persist with RHF/Zod", async ({ page }) => {
  const created: Array<{ path: string; body: Record<string, unknown>; idempotencyKey: string }> = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/reports/library" || path === "/reports/kpis") return route.fulfill({ json: [] });
    if (path === "/crm/sales-representatives") return route.fulfill({ json: [{ id: "rep-1", username: "rep.one", full_name: "Rep One", email: "rep@example.test" }] });
    if (path === "/reports/sales-performance") return route.fulfill({ json: { period_start: url.searchParams.get("period_start"), period_end: url.searchParams.get("period_end"), rows: [] } });
    if ((path === "/crm/sales-targets" || path === "/crm/commission-plans") && request.method() === "POST") {
      created.push({ path, body: request.postDataJSON(), idempotencyKey: request.headers()["idempotency-key"] || "" });
      return route.fulfill({ status: 201, json: { id: `created-${created.length}` } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/reports");
  await expect(page.getByRole("heading", { name: "Reports & Analytics" })).toBeVisible();

  const forms = page.locator("form");
  const targetForm = forms.nth(0);
  await targetForm.getByRole("combobox").selectOption("rep-1");
  await targetForm.locator('input[type="number"]').fill("0.00");
  await targetForm.getByRole("button", { name: "Save target for selected period" }).click();
  await expect(page.getByText("Target must be greater than zero.")).toBeVisible();
  expect(created).toHaveLength(0);
  await targetForm.locator('input[type="number"]').fill("10000.00");
  await targetForm.getByRole("button", { name: "Save target for selected period" }).click();
  await expect(page.getByText("Sales target saved")).toBeVisible();

  const commissionForm = forms.filter({ hasText: "Plan code" });
  await commissionForm.locator("input").nth(0).fill("STANDARD");
  await commissionForm.locator("input").nth(1).fill("Standard plan");
  await commissionForm.locator('input[type="number"]').fill("2.5");
  await commissionForm.locator('input[type="date"]').nth(0).fill("2026-11-01");
  await commissionForm.getByRole("button", { name: "Save commission plan" }).click();
  await expect(page.getByText("Commission plan saved")).toBeVisible();
  expect(created.map((entry) => entry.path)).toEqual(["/crm/sales-targets", "/crm/commission-plans"]);
  expect(created.every((entry) => entry.idempotencyKey)).toBe(true);
  expect(created[0].body).toMatchObject({ sales_rep_id: "rep-1", target_amount: 10000 });
  expect(created[1].body).toMatchObject({ code: "STANDARD", name: "Standard plan", rate_percent: 2.5 });
});
