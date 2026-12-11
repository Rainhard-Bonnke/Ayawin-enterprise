import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-finance-manager", email: "finance.manager@example.test", username: "finance.manager",
  role_name: "Finance Manager", permissions: withRegistryPermissions("Finance Manager", ["finance.ap.view", "finance.ap.create", "finance.ap.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("supplier payment validates its allocation and submits with an idempotency key", async ({ page }) => {
  let requestBody: Record<string, unknown> | undefined;
  let idempotencyKey = "";
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/tax/withholding/categories") return route.fulfill({ json: [] });
    if (path === "/master/vendors") return route.fulfill({ json: { data: [{ id: "supplier-1", name: "Ayawin Supplier", tax_id: "P123456789A", contact_name: "Finance", email: "supplier@example.test", phone: "0712345678" }] } });
    if (path === "/master/chart-of-accounts") return route.fulfill({ json: [{ id: "bank-1", account_code: "1110", account_name: "Main Bank", account_type: "asset", is_postable: true }] });
    if (path === "/procurement/goods-receipts") return route.fulfill({ json: [] });
    if (path === "/procurement/supplier-bills") return route.fulfill({ json: [{
      id: "bill-1", vendor_id: "supplier-1", vendor_name: "Ayawin Supplier", bill_no: "BILL-001",
      supplier_invoice_no: "SUP-001", bill_date: "2026-11-01", due_date: "2026-11-30", status: "posted",
      total_amount: 125, balance_due: 125, days_overdue: 0,
    }] });
    if (path === "/procurement/supplier-payments" && request.method() === "GET") return route.fulfill({ json: [] });
    if (path === "/procurement/supplier-payments" && request.method() === "POST") {
      requestBody = request.postDataJSON();
      idempotencyKey = request.headers()["idempotency-key"] || "";
      return route.fulfill({ status: 201, json: { id: "payment-1", payment_no: "PAY-001", amount: 25, status: "draft" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/accounts-payable");
  await expect(page.getByRole("heading", { name: "Accounts payable" })).toBeVisible();
  await page.getByRole("button", { name: "Record payment" }).click();
  await page.getByLabel("Supplier", { exact: true }).selectOption("supplier-1");
  await page.getByLabel("Pay from").selectOption("bank-1");
  await page.getByLabel("Amount allocated to SUP-001").fill("25.00");
  await page.getByLabel("Bank reference").fill("BANK-REF-001");
  await page.getByRole("button", { name: "Create payment draft" }).click();
  await expect(page.getByText("Payment draft PAY-001 submitted for approval. Posting unlocks after approval.")).toBeVisible();
  expect(idempotencyKey).toBeTruthy();
  expect(requestBody).toMatchObject({
    vendor_id: "supplier-1", bank_account_id: "bank-1", payment_method: "bank",
    reference_no: "BANK-REF-001", allocations: [{ bill_id: "bill-1", amount: 25 }],
  });
});

test("Accounts Payable viewer can deep-link but cannot create or post records", async ({ page }) => {
  const viewer = { id: "uat-ap-viewer", email: "ap.viewer@example.test", username: "ap.viewer", role_name: "Accounts Payable Viewer", permissions: withRegistryPermissions("Accounts Payable Viewer", ["finance.ap.view"]) };
  const viewerToken = `test.${Buffer.from(JSON.stringify({ ...viewer, sub: viewer.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: viewerToken, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: viewerToken, csrf_token: "uat-csrf-token", user: viewer } });
    if (path === "/auth/me") return route.fulfill({ json: viewer });
    if (path === "/tax/withholding/categories" || path === "/master/vendors" || path === "/master/chart-of-accounts" || path === "/procurement/goods-receipts" || path === "/procurement/supplier-payments") return route.fulfill({ json: [] });
    if (path === "/procurement/supplier-bills") return route.fulfill({ json: [{ id: "bill-draft", vendor_id: "supplier-1", vendor_name: "Supplier One", bill_no: "BILL-001", supplier_invoice_no: "SUP-001", bill_date: "2026-11-01", due_date: "2026-11-30", status: "draft", total_amount: 100, balance_due: 100, days_overdue: 0 }] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(viewer.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/accounts-payable");
  await expect(page.getByRole("heading", { name: "Accounts payable" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New supplier bill" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Record payment" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Post" })).toHaveCount(0);
});

test("supplier bill validates its account coding and creates an idempotent draft", async ({ page }) => {
  const posted: Array<{ body: Record<string, unknown>; idempotencyKey: string }> = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/tax/withholding/categories") return route.fulfill({ json: [] });
    if (path === "/master/vendors") return route.fulfill({ json: { data: [{ id: "supplier-1", name: "Ayawin Supplier", tax_id: "P123456789A", contact_name: "Finance", email: "supplier@example.test", phone: "0712345678" }] } });
    if (path === "/master/chart-of-accounts") return route.fulfill({ json: [{ id: "expense-1", account_code: "6100", account_name: "Transport Expense", account_type: "expense", is_postable: true }] });
    if (path === "/procurement/goods-receipts" || (path === "/procurement/supplier-bills" && request.method() === "GET") || path === "/procurement/supplier-payments") return route.fulfill({ json: [] });
    if (path === "/procurement/supplier-bills" && request.method() === "POST") {
      posted.push({ body: request.postDataJSON(), idempotencyKey: request.headers()["idempotency-key"] || "" });
      return route.fulfill({ status: 201, json: { id: "bill-draft-1", bill_no: "BILL-001" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/accounts-payable");
  await page.getByRole("button", { name: "New supplier bill" }).click();
  const billForm = page.locator("form").filter({ hasText: "Record supplier invoice" });
  await billForm.getByLabel("Supplier", { exact: true }).selectOption("supplier-1");
  await billForm.getByLabel("Supplier invoice number").fill("INV-SUP-100");
  await billForm.getByLabel("Invoice date").fill("2026-11-10");
  await billForm.getByLabel("Due date").fill("2026-11-30");
  await billForm.locator('input:not([type="date"]):not([type="number"])').nth(1).fill("Customer delivery transport");
  await billForm.locator('input[type="number"]').nth(0).fill("2");
  await billForm.locator('input[type="number"]').nth(1).fill("150.00");
  await billForm.locator('select').nth(3).selectOption("expense-1");
  await billForm.getByRole("button", { name: "Save draft bill" }).click();
  await expect(page.getByText("Supplier bill saved as draft")).toBeVisible();
  expect(posted).toHaveLength(1);
  expect(posted[0].idempotencyKey).toBeTruthy();
  expect(posted[0].body).toMatchObject({
    vendor_id: "supplier-1", supplier_invoice_no: "INV-SUP-100",
    lines: [{ description: "Customer delivery transport", account_id: "expense-1", quantity: 2, unit_price: 150 }],
  });
});
