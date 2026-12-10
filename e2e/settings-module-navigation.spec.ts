import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-finance-manager",
  email: "finance.manager@example.test",
  username: "finance.manager",
  role_name: "Finance Manager",
  permissions: withRegistryPermissions("Finance Manager", ["foundation.view", "finance.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Finance Manager can filter warehouse settings and follow the Tax Management cross-link", async ({ page }, testInfo) => {
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/master/warehouses") return route.fulfill({ json: { data: [{ id: "wh-1", name: "Main warehouse", address: "Nairobi", manager: "Amina" }] } });
    if (path.startsWith("/platform/integrations/") && path.endsWith("/settings")) return route.fulfill({ json: { provider_mode: "sandbox" } });
    if (path === "/platform/notifications/templates") return route.fulfill({ json: { templates: [] } });
    if (path === "/tax/summary") return route.fulfill({ json: { summary: [], obligations: [], deadlines: [], followUps: [] } });
    if (["/tax/withholding/categories", "/tax/withholding/obligations", "/master/chart-of-accounts", "/finance/bank-accounts"].includes(path)) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Sign out" }).first()).toBeVisible();
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "System Settings" })).toBeVisible();
  await page.getByRole("tab", { name: "Warehouses" }).click();
  await expect(page).toHaveURL(/\/settings\?tab=warehouses$/);
  await expect(page.getByText("Main warehouse")).toBeVisible();
  await page.getByPlaceholder("Search warehouse or manager...").fill("Amina");
  await expect(page.getByText("Main warehouse")).toBeVisible();
  await page.getByRole("tab", { name: "Tax & Excise" }).click();
  await expect(page).toHaveURL(/\/settings\?tab=tax$/);
  await expect(page.getByText(/does not display static rates/i)).toBeVisible();
  await page.getByRole("link", { name: "Open Tax Management" }).click();
  await expect(page).toHaveURL(/\/tax-management$/);
  await expect(page.getByRole("heading", { name: /Tax Management/ })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/settings\?tab=tax$/);
  await expect(page.getByRole("tab", { name: "Tax & Excise" })).toHaveAttribute("data-state", "active");
  await page.screenshot({ path: testInfo.outputPath("settings-tax-management-link.png"), fullPage: true });
});
