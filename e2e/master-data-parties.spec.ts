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

test("Owner validates and creates customer and supplier master records", async ({ page }) => {
  const customers: Array<Record<string, unknown>> = [];
  const suppliers: Array<Record<string, unknown>> = [];
  const submissions: Array<{ path: string; body: Record<string, unknown> }> = [];

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path.startsWith("/master/customers") && request.method() === "GET")
      return route.fulfill({ json: { data: customers } });
    if (path.startsWith("/master/vendors") && request.method() === "GET")
      return route.fulfill({ json: { data: suppliers } });
    if (path === "/master/customers" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      submissions.push({ path, body });
      const record = { ...body, id: "customer-100", kra_pin: body.tax_id, contact: body.phone };
      customers.push(record);
      return route.fulfill({ status: 201, json: record });
    }
    if (path === "/master/vendors" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      submissions.push({ path, body });
      const record = { ...body, id: "supplier-100", kra_pin: body.tax_id, contact: body.contact_name };
      suppliers.push(record);
      return route.fulfill({ status: 201, json: record });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/master-data?tab=customers");
  await expect(page.getByRole("heading", { name: "Master Data" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("button", { name: "Add customer" }).click();
  await page.getByLabel("Legal name").fill("Green Shop");
  await page.getByLabel("Tax ID / KRA PIN").fill("invalid");
  await page.getByLabel("Credit limit").fill("1250.50");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Enter a valid KRA PIN")).toBeVisible();
  expect(submissions).toHaveLength(0);

  await page.getByLabel("Tax ID / KRA PIN").fill("A123456789B");
  await page.getByLabel("Contact").fill("0712345678");
  await page.getByLabel("City / location").fill("Nairobi");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Green Shop" })).toBeVisible();
  expect(submissions[0]).toMatchObject({
    path: "/master/customers",
    body: { customer_code: "A123456789B", tax_id: "A123456789B", phone: "0712345678", city: "Nairobi", credit_limit: 1250.5 },
  });

  await page.getByRole("tab", { name: "Suppliers" }).click();
  await expect(page).toHaveURL(/tab=suppliers/);
  await page.getByRole("button", { name: "Add supplier" }).click();
  await page.getByLabel("Legal name").fill("Acme Beverages");
  await page.getByLabel("Tax ID / KRA PIN").fill("P123456789C");
  await page.getByLabel("Phone").fill("+254712345678");
  await page.getByLabel("Credit limit").fill("0.00");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Acme Beverages" })).toBeVisible();
  expect(submissions[1]).toMatchObject({
    path: "/master/vendors",
    body: { vendor_code: "P123456789C", tax_id: "P123456789C", phone: "+254712345678", credit_limit: 0 },
  });
});
