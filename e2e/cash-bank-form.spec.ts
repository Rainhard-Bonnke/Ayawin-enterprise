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

test("Cash & Bank account form validates ledger fields and submits idempotently", async ({ page }) => {
  const accounts: Array<Record<string, unknown>> = [];
  let createRequestHadIdempotencyKey = false;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/finance/bank-accounts" && request.method() === "GET") return route.fulfill({ json: accounts });
    if (path === "/finance/bank-reconciliations") return route.fulfill({ json: [] });
    if (path.startsWith("/finance/cash-book")) return route.fulfill({ json: { lines: [], accounts: [] } });
    if (path === "/finance/bank-accounts" && request.method() === "POST") {
      createRequestHadIdempotencyKey = Boolean(request.headers()["idempotency-key"]);
      const account = { ...request.postDataJSON(), id: "cash-bank-created" };
      accounts.push(account);
      return route.fulfill({ status: 201, json: account });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/cash-bank");
  await expect(page.getByRole("heading", { name: "Cash & Bank" })).toBeVisible();

  await page.getByLabel("Account code").fill("1200");
  await page.getByLabel("Currency").fill("KES");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText(/must start with 11/)).toBeVisible();
  expect(accounts).toHaveLength(0);

  await page.getByLabel("Account code").fill("1110");
  await page.getByLabel("Currency").fill("KE");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText(/valid 3-letter ISO currency/)).toBeVisible();
  expect(accounts).toHaveLength(0);

  await page.getByLabel("Currency").fill("kes");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Cash or bank account created.")).toBeVisible();
  expect(accounts).toHaveLength(1);
  expect(accounts[0].currency_code).toBe("KES");
  expect(createRequestHadIdempotencyKey).toBe(true);
});
