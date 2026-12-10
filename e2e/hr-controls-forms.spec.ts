import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-officer", email: "hr.officer@example.test", username: "hr.officer",
  role_name: "HR Officer", permissions: withRegistryPermissions("HR Officer", ["hr.view", "hr.create"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR claim validates an exact amount and submits idempotently", async ({ page }) => {
  let posted: { body: Record<string, unknown>; idempotencyKey: string } | null = null;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees") return route.fulfill({ json: [{ id: "employee-1", full_name: "Amina Example", status: "active" }] });
    if (["/hr/claims", "/hr/profile-change-requests", "/hr/leave-types", "/hr/payroll/leave-rules", "/hr/future-events", "/hr/retention-policies"].includes(path)) {
      if (request.method() === "POST" && path === "/hr/claims") {
        posted = { body: request.postDataJSON(), idempotencyKey: request.headers()["idempotency-key"] || "" };
        return route.fulfill({ status: 201, json: { id: "claim-1" } });
      }
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/hr?tab=controls&controlTab=claims");
  await page.getByLabel("Employee", { exact: true }).selectOption("employee-1");
  const claimForm = page.locator("form").filter({ hasText: "Submit claim" });
  const amount = claimForm.locator('input[type="number"]');
  await claimForm.locator('input:not([type="number"]):not([type="date"])').nth(1).fill("Taxi to customer site");
  await amount.fill("12.3");
  await page.getByRole("button", { name: "Submit claim" }).click();
  await expect(page.getByText("Enter an amount with exactly two decimal places.")).toBeVisible();
  expect(posted).toBeNull();
  await amount.fill("12.30");
  await page.getByRole("button", { name: "Submit claim" }).click();
  await expect.poll(() => posted).not.toBeNull();
  expect(posted?.body).toMatchObject({ employee_id: "employee-1", total_amount: 12.3, currency_code: "KES" });
  expect(posted?.idempotencyKey).toBeTruthy();
});
