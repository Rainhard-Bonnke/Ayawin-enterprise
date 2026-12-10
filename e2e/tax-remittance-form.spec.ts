import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-finance-manager", email: "finance.manager@example.test", username: "finance.manager",
  role_name: "Finance Manager", permissions: withRegistryPermissions("Finance Manager", ["finance.view", "finance.create", "finance.approve", "tax.view", "tax.create"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("WHT remittance validates selection and submits idempotently", async ({ page }) => {
  let body: Record<string, unknown> | undefined;
  let idempotencyKey = "";
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/tax/summary") return route.fulfill({ json: { summary: [], obligations: [], deadlines: [], followUps: [] } });
    if (path === "/tax/withholding/categories") return route.fulfill({ json: [] });
    if (path === "/tax/withholding/obligations") return route.fulfill({ json: [{
      id: "obligation-1", vendor_name: "Ayawin Supplier", vendor_code: "SUP-001", category_name: "Consulting",
      taxable_base: 1000, amount: 50, rate: 5, due_date: "2026-11-20", status: "outstanding",
    }] });
    if (path === "/master/chart-of-accounts") return route.fulfill({ json: [] });
    if (path === "/finance/bank-accounts") return route.fulfill({ json: [{ id: "bank-1", account_code: "1110", account_name: "Main Bank", currency_code: "KES" }] });
    if (path === "/tax/withholding/remittances" && request.method() === "POST") {
      body = request.postDataJSON();
      idempotencyKey = request.headers()["idempotency-key"] || "";
      return route.fulfill({ status: 201, json: { id: "remittance-1", status: "posted" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/tax-management");
  await expect(page.getByRole("heading", { name: "Tax Management" })).toBeVisible();
  await page.getByLabel("Select Ayawin Supplier withholding obligation").check();
  await page.getByLabel("Remittance date").fill("2026-11-14");
  await page.getByLabel("Payment reference").fill("BANK-WHT-001");
  await page.getByLabel("Pay from").selectOption("bank-1");
  await page.getByRole("button", { name: "Remit 1 obligations" }).click();
  await expect(page.getByText("Withholding remittance posted and certificates issued")).toBeVisible();
  expect(idempotencyKey).toBeTruthy();
  expect(body).toEqual({
    obligation_ids: ["obligation-1"], remittance_date: "2026-11-14",
    payment_reference: "BANK-WHT-001", bank_account_id: "bank-1",
  });
});
