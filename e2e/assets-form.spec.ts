import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-finance-manager",
  email: "finance.manager@example.test",
  username: "finance.manager",
  role_name: "Finance Manager",
  permissions: withRegistryPermissions("Finance Manager", ["finance.view", "finance.create", "finance.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Finance Manager registers and disposes an asset with validated financial fields", async ({ page }) => {
  const assets: Array<Record<string, unknown>> = [{
    id: "asset-existing", asset_code: "VAN-001", name: "Delivery van", category: "Vehicles",
    acquisition_date: "2025-01-01", acquisition_cost: 2500000, residual_value: 250000,
    useful_life_months: 60, location: "Nairobi", serial_number: "SN-001", status: "active", notes: "",
  }];
  let createRequestHadIdempotencyKey = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/assets" && request.method() === "GET") return route.fulfill({ json: assets });
    if (path === "/assets" && request.method() === "POST") {
      createRequestHadIdempotencyKey = Boolean(request.headers()["idempotency-key"]);
      const body = request.postDataJSON();
      const asset = {
        ...body,
        id: "asset-created",
        status: "active",
        acquisition_approval_status: "approved",
        disposal_approval_status: "none",
        approval_history: [],
      };
      assets.push(asset);
      return route.fulfill({ status: 201, json: asset });
    }
    if (path === "/assets/asset-created/dispose" && request.method() === "PATCH") {
      const current = assets.find((asset) => asset.id === "asset-created");
      if (current) current.status = "disposed";
      return route.fulfill({ json: { asset: current, impact: { gain_or_loss: -500, net_book_value: 1000, disposal_value: 500 }, note: "Disposed" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/assets");
  await expect(page.getByRole("heading", { name: "Assets" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .include('main[aria-label="Workspace"]')
    .analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("button", { name: "Add asset" }).click();
  await page.getByLabel("Asset code").fill("AST-E2E");
  await page.getByLabel("Asset name").fill("Nairobi delivery truck");
  await page.getByLabel("Category").fill("Vehicles");
  await page.getByLabel("Acquisition date").fill("2026-11-01");
  await page.getByLabel("Acquisition cost (KES)").fill("2500.001");
  await page.getByLabel("Residual value (KES)").fill("0.00");
  await page.getByLabel("Useful life (months)").fill("60");
  await page.getByRole("button", { name: "Save asset" }).click();
  await expect(page.getByText("Enter an amount with exactly two decimal places")).toBeVisible();
  expect(assets.some((asset) => asset.id === "asset-created")).toBe(false);

  await page.getByLabel("Acquisition cost (KES)").fill("2500.00");
  await page.getByRole("button", { name: "Save asset" }).click();
  await expect(page.getByText("Asset acquisition submitted for approval")).toBeVisible();
  expect(createRequestHadIdempotencyKey).toBe(true);

  const createdRow = page.getByRole("row").filter({ hasText: "AST-E2E" });
  await expect(createdRow).toBeVisible();
  await createdRow.getByRole("button", { name: "Dispose" }).click();
  await page.getByLabel("Disposal type").selectOption("write_off");
  await page.getByRole("button", { name: "Submit for approval" }).click();
  await expect(page.getByText("Enter a reason for this disposal type")).toBeVisible();
  await page.getByLabel("Note").fill("Vehicle written off after inspection");
  await page.getByRole("button", { name: "Submit for approval" }).click();
  await expect(page.getByText("Asset disposal submitted for approval")).toBeVisible();
  await expect(createdRow.getByText("disposed")).toBeVisible();
});
