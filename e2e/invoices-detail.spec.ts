import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-sales-manager", email: "sales.manager@example.test", username: "sales.manager",
  role_name: "Sales Manager", permissions: withRegistryPermissions("Sales Manager", ["sales.view", "sales.invoice.create", "sales.invoice.post", "sales.receipt.create"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("sales manager opens an invoice and verifies its document hash", async ({ page }) => {
  let verificationInput: string | undefined;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/master/customers") return route.fulfill({ json: [] });
    if (path === "/master/items") return route.fulfill({ json: [] });
    if (path === "/sales/invoices" && request.method() === "GET") return route.fulfill({ json: [{ id: "invoice-1", invoice_no: "INV-001", invoice_date: "2026-11-01", due_date: "2026-11-30", customer_name: "Kifaru Traders", customer_tax_id: "P123456789A", etr: "ETR-001", etims_status: "accepted", subtotal: 1000, tax_amount: 160, total_amount: 1160, status: "posted" }] });
    if (path === "/sales/invoices/INV-001/verify" && request.method() === "GET") {
      verificationInput = url.searchParams.get("hash") || undefined;
      return route.fulfill({ json: { verification_hash: "sha256:invoice-hash", valid: true } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/invoices");
  await page.getByRole("row", { name: /INV-001/ }).click();
  await expect(page.getByRole("heading", { name: "Tax Invoice — INV-001" })).toBeVisible();
  await page.getByPlaceholder("Paste verification hash (optional)").fill("known-hash");
  await page.getByRole("button", { name: "Verify Document" }).click();
  await expect(page.getByText("Server hash: sha256:invoice-hash")).toBeVisible();
  await expect(page.getByText("Result: Valid document hash")).toBeVisible();
  expect(verificationInput).toBe("known-hash");
});
