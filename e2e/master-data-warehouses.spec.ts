import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-master-data-owner",
  email: "master.data.owner@example.test",
  username: "master.data.owner",
  role_name: "Owner",
  permissions: withRegistryPermissions("Owner", ["master_data.view", "master_data.create", "master_data.edit"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Owner validates and creates a warehouse", async ({ page }) => {
  const warehouses: Array<Record<string, unknown>> = [];
  const submissions: Array<Record<string, unknown>> = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path.startsWith("/master/warehouses") && request.method() === "GET")
      return route.fulfill({ json: { data: warehouses } });
    if (path === "/master/warehouses" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      submissions.push(body);
      warehouses.push({ ...body, id: "warehouse-100" });
      return route.fulfill({ status: 201, json: { ...body, id: "warehouse-100" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/master-data?tab=warehouses");
  await expect(page.getByRole("heading", { name: "Master Data" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("button", { name: "Add warehouse" }).click();
  await page.getByLabel("Code").fill("WH-01");
  await page.getByLabel("Name").fill("Main depot");
  await page.getByLabel("Phone").fill("555");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Enter a Kenyan number", { exact: false })).toBeVisible();
  expect(submissions).toHaveLength(0);

  await page.getByLabel("Phone").fill("0712345678");
  await page.getByLabel("City").fill("Nairobi");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "WH-01" })).toContainText("Main depot");
  expect(submissions).toEqual([
    { code: "WH-01", name: "Main depot", city: "Nairobi", phone: "0712345678" },
  ]);
});
