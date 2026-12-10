import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-storekeeper",
  email: "storekeeper@example.test",
  username: "storekeeper",
  role_name: "Storekeeper",
  permissions: withRegistryPermissions("Storekeeper", ["inventory.view", "inventory.adjust"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Storekeeper opens inventory and sees normalized stock from the API", async ({ page }) => {
  const dispatchedTransfers: Array<Record<string, unknown>> = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/inventory/stock")
      return route.fulfill({
        json: [
          {
            item_id: "item-42",
            item_name: "Ayawin Orange Soda",
            item_code: "SKU-42",
            category: "Soft Drinks",
            avg_unit_cost: "18.25",
            reorder_point: "6",
            warehouse_id: "warehouse-1",
            warehouse_name: "Nairobi Main",
            quantity: "4",
            reserved_quantity: "1",
            available_quantity: "3",
          },
        ],
      });
    if (path === "/master/warehouses")
      return route.fulfill({
        json: {
          data: [
            { id: "warehouse-1", name: "Nairobi Main" },
            { id: "warehouse-2", name: "Mombasa Depot" },
          ],
        },
      });
    if (path === "/master/items")
      return route.fulfill({
        json: {
          data: [
            {
              id: "item-42",
              item_code: "SKU-42",
              name: "Ayawin Orange Soda",
              standard_cost: 18.25,
              reorder_point: 6,
              lot_tracking_enabled: false,
              is_stock_item: true,
              is_active: true,
            },
          ],
        },
      });
    if (path === "/inventory/transfers" && request.method() === "POST") {
      dispatchedTransfers.push(request.postDataJSON() as Record<string, unknown>);
      return route.fulfill({ json: { id: "transfer-1", transfer_no: "TR-2026-0001", ok: true } });
    }
    if (path.startsWith("/intelligence/inventory/findings")) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/inventory");
  await expect(page.getByRole("heading", { name: "Inventory & Warehouse" })).toBeVisible();
  await expect(page.getByText("Stock Value · all locations")).toBeVisible();
  await expect(page.getByText("KES 73", { exact: true })).toBeVisible();
  await expect(page.getByText("Unique SKUs")).toBeVisible();
  await expect(page.getByText("Below Reorder Point")).toBeVisible();
  await expect(page.getByText("Expiry Tracking")).toBeVisible();
  await expect(page.getByText("Not available", { exact: true })).toBeVisible();
  await expect(
    page.getByText("No open rule findings. Run a stock check to review current exceptions."),
  ).toBeVisible();
  await page.screenshot({ path: "docs/evidence/inventory-summary-cards.png", fullPage: true });
  const row = page.getByRole("row").filter({ hasText: "SKU-42" });
  await expect(row).toContainText("Ayawin Orange Soda");
  await expect(row).toContainText("Nairobi Main");
  await expect(row).toContainText("4");
  await expect(row).toContainText("3");
  await page.getByRole("button", { name: "Transfer" }).click();
  await expect(page.getByRole("dialog").getByText("Warehouse transfer")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "From warehouse" })).toContainText(
    "Nairobi Main",
  );
  await expect(page.getByRole("combobox", { name: "To warehouse" })).toContainText(
    "Mombasa Depot",
  );
  await page.getByLabel("Quantity").fill("2.5");
  await page.getByLabel("Notes (optional)").fill("Rebalance branch stock");
  await page.screenshot({ path: "docs/evidence/inventory-transfer-dialog.png", fullPage: true });
  await page.getByRole("combobox", { name: "From warehouse" }).click();
  await page.getByRole("option", { name: "Mombasa Depot" }).click();
  await page.getByRole("button", { name: "Post transfer" }).click();
  await expect(page.getByText("Choose different source and destination warehouses")).toBeVisible();
  await page.getByRole("combobox", { name: "From warehouse" }).click();
  await page.getByRole("option", { name: "Nairobi Main" }).click();
  await page.getByRole("button", { name: "Post transfer" }).click();
  await expect(page.getByText("Transfer dispatched and in transit: TR-2026-0001")).toBeVisible();
  expect(dispatchedTransfers).toEqual([
    {
      from_warehouse_id: "warehouse-1",
      to_warehouse_id: "warehouse-2",
      lines: [{ item_id: "item-42", quantity: 2.5 }],
      notes: "Rebalance branch stock",
    },
  ]);
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations, JSON.stringify(accessibility.violations, null, 2)).toEqual([]);
});
