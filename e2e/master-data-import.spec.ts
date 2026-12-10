import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-master-data-owner",
  email: "master.data.owner@example.test",
  username: "master.data.owner",
  role_name: "Owner",
  permissions: withRegistryPermissions("Owner", ["master_data.view", "master_data.create"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Owner imports a quoted customer CSV row into the master data import API", async ({ page }) => {
  let importedPayload: Record<string, unknown> | null = null;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/master/items") return route.fulfill({ json: { data: [] } });
    if (path === "/master/tax-groups") return route.fulfill({ json: [] });
    if (path === "/platform/import" && request.method() === "POST") {
      importedPayload = request.postDataJSON();
      return route.fulfill({ json: { job_id: "job-1", total: 1, success: 1, errors: [] } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/master-data?tab=import");
  await expect(page.getByRole("heading", { name: "Master Data" })).toBeVisible();
  await page.getByRole("button", { name: "Customers", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "customers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('customer_code,name,email,tax_id,credit_limit\r\nC-1,"Soda, Amina",amina@example.test,P051234567X,100.00'),
  });

  await expect(page.getByText("Imported 1 of 1 rows")).toBeVisible();
  expect(importedPayload).toMatchObject({
    entity_type: "customers",
    rows: [{ customer_code: "C-1", name: "Soda, Amina", email: "amina@example.test", tax_id: "P051234567X", credit_limit: 100 }],
  });
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);
});
