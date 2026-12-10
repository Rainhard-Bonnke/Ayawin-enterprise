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

test("Owner adds a dated VAT version and rejects an invalid rate before sending", async ({ page }) => {
  const rates: Array<Record<string, unknown>> = [
    { id: "rate-1", code: "VAT16", name: "VAT16 16%", rate: 16, tax_type: "vat", basis: "percentage", effective_from: "2026-01-01", effective_to: null, tax_groups: ["STD-VAT"] },
    { id: "rate-0", code: "VAT0", name: "VAT0 0%", rate: 0, tax_type: "vat", basis: "percentage", effective_from: "2026-01-01", effective_to: null, tax_groups: ["ZERO"] },
  ];
  const submitted: Array<Record<string, unknown>> = [];

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/master/tax-rates" && request.method() === "GET")
      return route.fulfill({ json: { data: rates } });
    if (path === "/master/tax-rates" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      submitted.push(body);
      const previous = rates.find((rate) => rate.code === body.code && rate.effective_to == null);
      if (previous) {
        const effective = new Date(`${String(body.effective_from)}T00:00:00Z`);
        effective.setUTCDate(effective.getUTCDate() - 1);
        previous.effective_to = effective.toISOString().slice(0, 10);
      }
      const row = { ...body, id: `rate-${rates.length + 1}`, tax_groups: [] };
      rates.push(row);
      return route.fulfill({ json: row });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/master-data?tab=tax");
  await expect(page.getByRole("heading", { name: "VAT rate history" })).toBeVisible();
  await expect(page.getByText("VAT16 16%", { exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("button", { name: "Add effective rate" }).click();
  await page.getByLabel("Rate (%)").fill("101");
  await page.getByRole("button", { name: "Save rate version" }).click();
  await expect(page.getByText("Enter a VAT rate from 0 to 100 and its effective date.")).toBeVisible();
  expect(submitted).toHaveLength(0);

  await page.getByLabel("Rate (%)").fill("17.5");
  await page.getByLabel("Effective from").fill("2026-12-01");
  await page.getByRole("button", { name: "Save rate version" }).click();
  await expect(page.getByText("VAT16 17.5% saved from 2026-12-01; prior rate history was retained.")).toBeVisible();
  expect(submitted).toHaveLength(1);
  expect(submitted[0]).toMatchObject({ code: "VAT16", rate: 17.5, effective_from: "2026-12-01" });
  await expect(page.getByText("VAT16 17.5%", { exact: true })).toBeVisible();
});
