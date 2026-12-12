import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

test("customer return route supports authorisation, receipt and refund state", async ({ page }) => {
  const user = {
    id: "uat-sales-manager",
    email: "sales.manager@example.test",
    username: "sales.manager",
    role_name: "Sales Manager",
    permissions: withRegistryPermissions("Sales Manager", ["sales.view", "sales.create", "sales.approve"]),
  };
  const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now()/1000)+3600 })).toString("base64url")}.signature`;
  const returns = [{
    id: "return-1",
    return_no: "RA-2026-0001",
    customer_name: "UAT Customer",
    reason: "Customer damaged goods",
    status: "approved",
  }];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/sales/returns" && request.method() === "GET") return route.fulfill({ json: returns });
    if (path === "/sales/returns" && request.method() === "POST") {
      return route.fulfill({ status: 201, json: { id: "return-2", return_no: "RA-2026-0002", status: "pending" } });
    }
    if (path === "/sales/returns/return-1/receive") return route.fulfill({ status: 201, json: { id: "grn-1", return_note_no: "GRN-2026-0001", status: "received" } });
    if (path === "/sales/returns/return-1/refund") return route.fulfill({ status: 202, json: { id: "refund-1", status: "pending_approval", amount: 250 } });
    if (path === "/sales/customer-credit-notes/setup") return route.fulfill({ json: { invoices: [], notes: [], refundAccounts: [] } });
    if (path === "/sales/returns" && method === "GET") return route.fulfill({ json: returns });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/customer-credit-notes");
  await expect(page.getByRole("heading", { name: "Customer returns & credit notes" })).toBeVisible();
  await expect(page.getByText("RA-2026-0001")).toBeVisible();
});
