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

test("bank reconciliation validates the imported statement and submits idempotently", async ({ page }, testInfo) => {
  let submitted: Record<string, unknown> | undefined;
  let idempotencyKey = "";
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/finance/bank-accounts") return route.fulfill({ json: [{ id: "bank-1", account_code: "1110", account_name: "Main Bank", currency_code: "KES" }] });
    if (path === "/finance/bank-reconciliations" && request.method() === "GET") return route.fulfill({ json: [] });
    if (path === "/finance/bank-reconciliations" && request.method() === "POST") {
      submitted = request.postDataJSON();
      idempotencyKey = request.headers()["idempotency-key"] || "";
      return route.fulfill({ status: 201, json: {
        id: "reconciliation-1", bank_account_id: "bank-1", account_code: "1110", account_name: "Main Bank",
        currency_code: "KES", statement_reference: "Statement November", statement_start: "2026-11-01",
        statement_end: "2026-11-30", opening_balance: 1000, closing_balance: 950,
        status: "draft", line_count: 1, matched_count: 0, lines: [], outstanding_book_lines: [],
      } });
    }
    if (path === "/finance/bank-reconciliations/reconciliation-1") return route.fulfill({ json: {
      id: "reconciliation-1", bank_account_id: "bank-1", account_code: "1110", account_name: "Main Bank",
      currency_code: "KES", statement_reference: "Statement November", statement_start: "2026-11-01",
      statement_end: "2026-11-30", opening_balance: 1000, closing_balance: 950,
      status: "draft", line_count: 1, matched_count: 0, lines: [], outstanding_book_lines: [],
    } });
    if (path === "/finance/bank-reconciliations/reconciliation-1/candidates") return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/bank-reconciliation");
  await expect(page.getByRole("heading", { name: "Bank reconciliation" })).toBeVisible();

  await page.getByLabel("Statement reference").fill("Statement November");
  await page.getByLabel("From date").fill("2026-11-01");
  await page.getByLabel("To date").fill("2026-11-30");
  await page.getByLabel("Opening balance (KES)").fill("1000.00");
  await page.getByLabel("Closing balance (KES)").fill("1000.00");
  await page.getByLabel("Bank CSV file").setInputFiles({
    name: "statement.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Date,Reference,Description,Debit,Credit\n2026-11-10,TX-001,Supplier payment,50.00,0\n"),
  });
  await expect(page.getByText("Does not match the entered closing balance.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Import and prepare matching" })).toBeDisabled();
  expect(submitted).toBeUndefined();

  await page.getByLabel("Closing balance (KES)").fill("950.00");
  await page.getByRole("button", { name: "Import and prepare matching" }).click();
  await expect(page.getByText("Bank statement imported.")).toBeVisible();
  expect(idempotencyKey).toBeTruthy();
  expect(submitted).toMatchObject({
    bank_account_id: "bank-1",
    statement_reference: "Statement November",
    opening_balance: 1000,
    closing_balance: 950,
    lines: [{ reference: "TX-001", debit: 50, credit: 0 }],
  });
  await page.screenshot({ path: testInfo.outputPath("bank-reconciliation-imported.png"), fullPage: true });
});
