import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "expense-employee-1",
  email: "employee@example.test",
  username: "employee",
  role_name: "Admin",
  permissions: withRegistryPermissions("Admin", ["finance.view", "finance.create", "finance.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("expense claim and reimbursement forms validate exact money and post idempotently", async ({ page }) => {
  const claims: Array<Record<string, unknown>> = [{
    id: "approved-claim-1", employee: "Other employee", category: "Travel", amount: 400,
    status: "approved", date: "2026-11-13", attachment_count: 1,
    approval_journal_id: "journal-approval", payment_journal_id: null,
    decision_note: null, requested_by: "employee-2", reviewed_by: "manager-1",
  }];
  const moneyPostKeys: string[] = [];
  let claimCreateCount = 0;
  let reimbursementCount = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const method = request.method();
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && method === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && method === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/expenses/summary") return route.fulfill({ json: { summary: [], claims, budgets: [], status: "Ready" } });
    if (path === "/expenses/categories") return route.fulfill({ json: [{ id: "travel", code: "TRAVEL", name: "Travel", receipt_required: true, per_claim_limit: null }] });
    if (path === "/finance/bank-accounts") return route.fulfill({ json: [{ id: "bank-1", account_code: "1110", account_name: "Main bank", currency_code: "KES", is_active: true, is_postable: true }] });
    if (path === "/expenses/claims" && method === "POST") {
      claimCreateCount += 1;
      moneyPostKeys.push(request.headers()["idempotency-key"] || "");
      const body = request.postDataJSON() as Record<string, unknown>;
      claims.push({ id: "new-claim-1", employee: "employee", category: "Travel", amount: (body.lines as Array<{amount:number}>)[0].amount, status: "submitted", date: body.claim_date, attachment_count: 0, requested_by: user.id, reviewed_by: null });
      return route.fulfill({ status: 201, json: { id: "new-claim-1" } });
    }
    if (path === "/expenses/claims/new-claim-1/attachments" && method === "POST") {
      const claim = claims.find((row) => row.id === "new-claim-1");
      if (claim) claim.attachment_count = 1;
      return route.fulfill({ status: 201, json: { id: "receipt-1" } });
    }
    if (path === "/expenses/claims/approved-claim-1/payments" && method === "POST") {
      reimbursementCount += 1;
      moneyPostKeys.push(request.headers()["idempotency-key"] || "");
      const claim = claims.find((row) => row.id === "approved-claim-1");
      if (claim) claim.status = "paid";
      return route.fulfill({ status: 201, json: { id: "payment-1", journal_id: "journal-payment-1" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${method} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/expenses-management");
  await expect(page.getByRole("heading", { name: "Expenses Management" })).toBeVisible();

  await page.getByRole("button", { name: "Submit claim" }).click();
  await page.getByLabel("Category").selectOption("travel");
  await page.getByLabel("Claim description").fill("Customer delivery visit");
  await page.getByLabel("Expense line").fill("Taxi fare");
  await page.getByLabel("Amount (KES)").fill("1250.001");
  await page.getByLabel("Receipt").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: Buffer.from("expense receipt") });
  await page.getByRole("button", { name: "Submit claim" }).last().click();
  await expect(page.getByText("Enter an amount with exactly two decimal places")).toBeVisible();
  expect(claimCreateCount).toBe(0);

  await page.getByLabel("Amount (KES)").fill("1250.00");
  await page.getByRole("button", { name: "Submit claim" }).last().click();
  await expect(page.getByText("Receipt attached to expense claim")).toBeVisible();
  expect(claimCreateCount).toBe(1);
  expect(moneyPostKeys[0]).toBeTruthy();

  const approvedRow = page.getByRole("row").filter({ hasText: "Other employee" });
  await approvedRow.getByRole("button", { name: "Reimburse" }).click();
  await page.getByRole("button", { name: "Post reimbursement" }).click();
  await expect(page.getByText("Enter a payment reference")).toBeVisible();
  await expect(page.getByText("Choose a cash or bank account")).toBeVisible();
  expect(reimbursementCount).toBe(0);

  await page.getByLabel("Payment reference").fill("BANK-REF-2026-001");
  await page.getByLabel("Cash or bank account").selectOption("bank-1");
  await page.getByRole("button", { name: "Post reimbursement" }).click();
  await expect(page.getByText("Reimbursement posted to the selected bank account")).toBeVisible();
  expect(reimbursementCount).toBe(1);
  expect(moneyPostKeys[1]).toBeTruthy();
});
