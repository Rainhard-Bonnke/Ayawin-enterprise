import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-storekeeper-1",
  email: "storekeeper@example.test",
  username: "storekeeper",
  role_name: "Storekeeper",
  permissions: withRegistryPermissions("Storekeeper", ["inventory.view", "inventory.material_requisition.create"]),
};
const token = `test.${Buffer.from(JSON.stringify({
  sub: user.id,
  email: user.email,
  role_name: user.role_name,
  permissions: user.permissions,
  exp: Math.floor(Date.now() / 1000) + 3600,
})).toString("base64url")}.signature`;

test("Storekeeper creates and submits an internal material requisition", async ({ page }, testInfo) => {
  let requisitions: Array<Record<string, unknown>> = [];
  let createHasIdempotencyKey = false;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/inventory/material-requisitions" && request.method() === "GET") return route.fulfill({ json: requisitions });
    if (path === "/master/items") return route.fulfill({ json: { data: [
      { id: "item-1", item_code: "WATER-500", name: "Water 500ml", is_active: true, is_stock_item: true },
    ] } });
    if (path === "/master/warehouses") return route.fulfill({ json: { data: [
      { id: "warehouse-1", code: "WH-MAIN", name: "Main warehouse", is_active: true },
    ] } });
    if (path === "/inventory/material-requisitions" && request.method() === "POST") {
      createHasIdempotencyKey = Boolean(request.headers()["idempotency-key"]);
      requisitions = [{
        ...request.postDataJSON(),
        id: "requisition-1",
        request_no: "MR-2026-00001",
        requested_by: user.id,
        requester_name: "Storekeeper",
        created_at: "2026-11-17T08:00:00Z",
        status: "draft",
        warehouse_name: "Main warehouse",
        line_count: 1,
        requested_units: 8,
        issued_units: 0,
      }];
      return route.fulfill({ status: 201, json: requisitions[0] });
    }
    if (path === "/inventory/material-requisitions/requisition-1/submit" && request.method() === "POST") {
      requisitions = requisitions.map((row) => ({ ...row, status: "submitted" }));
      return route.fulfill({ json: requisitions[0] });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  const restoredSession = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/auth/me"));
  await page.goto("/login");
  await restoredSession;
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("button", { name: "Inventory" }).click();
  await expect(page.getByRole("link", { name: "Inventory Reports" })).toBeVisible();
  await page.getByRole("link", { name: "Inventory Reports" }).click();
  await page.goto("/stock-analysis?tab=material-requisitions");
  await expect(page.getByRole("heading", { name: "Material requisitions" })).toBeVisible();
  await expect(page.getByText(/No material requisitions yet/)).toBeVisible();
  await page.getByRole("button", { name: "New requisition" }).click();
  await page.getByRole("combobox").nth(0).click();
  await page.getByRole("option", { name: "Main warehouse" }).click();
  await page.getByPlaceholder("Explain what these materials will be used for").fill("Internal event stock");
  await page.getByRole("combobox").nth(1).click();
  await page.getByRole("option", { name: /WATER-500/ }).click();
  await page.getByLabel("Requested quantity").fill("8");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("MR-2026-00001")).toBeVisible();
  expect(createHasIdempotencyKey).toBe(true);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("submitted", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New requisition" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("material-requisition-submitted.png"), fullPage: true });
});
