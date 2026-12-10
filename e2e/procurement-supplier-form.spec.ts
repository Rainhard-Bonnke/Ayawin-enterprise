import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-procurement-owner",
  email: "procurement.owner@example.test",
  username: "procurement.owner",
  role_name: "Owner",
  permissions: withRegistryPermissions("Owner", ["procurement.view", "procurement.create", "procurement.edit"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("Procurement validates supplier details and stores the selected payment-term id", async ({ page }) => {
  const suppliers: Array<Record<string, unknown>> = [];
  const purchaseOrders: Array<Record<string, unknown>> = [];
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
    if (path === "/procurement/purchase-orders/po-100" && request.method() === "GET")
      return route.fulfill({
        json: {
          id: "po-100",
          po_number: "PO-100",
          lines: [
            {
              id: "po-line-1",
              item_id: "item-1",
              item_code: "SODA-001",
              item_name: "Sparkling Soda",
              quantity: 24,
              qty_received: 4,
              unit_cost: 62.5,
              lot_tracking_enabled: true,
              expiry_tracking_enabled: true,
            },
          ],
        },
      });
    if (path === "/procurement/purchase-orders" && request.method() === "GET")
      return route.fulfill({ json: purchaseOrders });
    if (path.startsWith("/procurement/goods-receipts")) return route.fulfill({ json: [] });
    if (path.startsWith("/master/vendors") && request.method() === "GET")
      return route.fulfill({ json: { data: suppliers } });
    if (path.startsWith("/master/payment-terms") && request.method() === "GET")
      return route.fulfill({ json: { data: [{ id: "terms-net30", code: "NET30", name: "Net 30 days" }] } });
    if (path === "/master/vendors" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      submissions.push(body);
      const supplier = { ...body, id: "supplier-100", tax_id: body.tax_id, contact_name: body.contact_name };
      suppliers.push(supplier);
      return route.fulfill({ status: 201, json: supplier });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/procurement?tab=purchase-orders");
  await expect(page.getByRole("tab", { name: "Purchase Orders" })).toHaveAttribute("data-state", "active");
  await expect(page.getByText("No purchase orders match your filters.")).toBeVisible();
  await page.screenshot({ path: "docs/evidence/procurement-purchase-orders.png", fullPage: true });
  await page.goto("/procurement?tab=receipts");
  await expect(page.getByRole("tab", { name: "Goods Receipts" })).toHaveAttribute("data-state", "active");
  await expect(page.getByText("No goods receipts posted yet.")).toBeVisible();
  await expect(page.getByText("Loading suppliers...")).toHaveCount(0);
  await page.screenshot({ path: "docs/evidence/procurement-goods-receipts.png", fullPage: true });
  purchaseOrders.push({
    id: "po-100",
    po_number: "PO-100",
    status: "sent",
    order_date: "2026-11-15",
    vendor_name: "Ayawin Beverages Ltd",
    warehouse_name: "Nairobi Main",
    total_amount: 1500,
  });
  await page.goto("/procurement?tab=purchase-orders");
  await expect(page.getByRole("row").filter({ hasText: "PO-100" })).toBeVisible();
  await page.getByRole("button", { name: "Receive" }).click();
  await expect(page.getByRole("heading", { name: "Receive purchase order PO-100" })).toBeVisible();
  await expect(page.getByText("Sparkling Soda")).toBeVisible();
  await page.getByLabel("Receive quantity SODA-001").fill("12");
  await page.getByLabel("Inspection SODA-001").selectOption("quarantine");
  await page.getByLabel("Inspection reason SODA-001").fill("Seal damaged");
  await expect(page.getByLabel("Receive quantity SODA-001")).toHaveValue("12");
  await expect(page.getByLabel("Batch SODA-001")).toHaveAttribute("placeholder", "Required");
  await page.screenshot({ path: "docs/evidence/procurement-goods-receipt-dialog.png", fullPage: true });
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.goto("/procurement?tab=suppliers");
  await expect(page.getByRole("heading", { name: "Procurement & Suppliers" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Suppliers" })).toHaveAttribute("data-state", "active");
  const accessibility = await new AxeBuilder({ page }).include("main").analyze();
  expect(accessibility.violations.map((violation) => violation.id)).toEqual([]);

  await page.getByRole("tabpanel", { name: "Suppliers" }).getByRole("button", { name: "New Supplier" }).click();
  await page.getByLabel("Supplier Name").fill("Ayawin Beverages Ltd");
  await page.getByLabel("KRA PIN").fill("invalid");
  await page.getByLabel("Credit Limit").fill("1200.50");
  await page.getByRole("button", { name: "Create Supplier" }).click();
  await expect(page.getByText("Enter a valid KRA PIN")).toBeVisible();
  expect(submissions).toHaveLength(0);

  await page.getByLabel("KRA PIN").fill("A123456789B");
  await page.getByLabel("Phone").fill("+254712345678");
  await page.getByLabel("Email").fill("accounts@ayawin.test");
  await page.getByRole("button", { name: "Create Supplier" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Ayawin Beverages Ltd" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Ayawin Beverages Ltd" })).toContainText("Net 30 days");
  await page.getByText("Supplier Ayawin Beverages Ltd created").waitFor({ state: "hidden", timeout: 6000 });
  await page.screenshot({ path: "docs/evidence/procurement-supplier-form.png", fullPage: true });
  expect(submissions[0]).toMatchObject({
    vendor_code: "A123456789B",
    tax_id: "A123456789B",
    payment_terms_id: "terms-net30",
    credit_limit: 1200.5,
  });
});
