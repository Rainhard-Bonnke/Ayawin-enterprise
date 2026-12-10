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

test("Owner creates an item with its tax group and lot tracking configuration", async ({ page }) => {
  const items: Array<Record<string, unknown>> = [];
  const requests: Array<{ method: string; body: Record<string, unknown> }> = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/master/items" && request.method() === "GET")
      return route.fulfill({ json: { data: items } });
    if (path === "/master/tax-groups")
      return route.fulfill({ json: { data: [{ id: "tax-standard", code: "STD-VAT", name: "Standard VAT", tax_treatment: "standard" }] } });
    if (path === "/master/items" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      requests.push({ method: "POST", body });
      const created = { ...body, id: "item-100", is_active: true };
      items.unshift(created);
      return route.fulfill({ status: 201, json: created });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/master-data?tab=items");
  await expect(page.getByRole("heading", { name: "Master Data" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Item code (SKU)").fill("SKU-100");
  await page.getByLabel("Name", { exact: true }).fill("Orange Soda");
  await page.getByLabel("Standard cost").fill("18.25");
  await page.getByLabel("Reorder point").fill("6.5");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("row").filter({ hasText: "SKU-100" })).toContainText("Orange Soda");
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    method: "POST",
    body: {
      item_code: "SKU-100",
      name: "Orange Soda",
      standard_cost: 18.25,
      reorder_point: 6.5,
      tax_group_id: "tax-standard",
      lot_tracking_enabled: true,
      etims_package_quantity: null,
    },
  });
});
