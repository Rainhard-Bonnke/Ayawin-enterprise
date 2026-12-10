import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-payroll-officer",
  email: "hr.payroll@example.test",
  username: "hr.payroll",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view", "hr.create", "hr.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR payroll deep link loads the selected run, statutory totals, remittances and payslips", async ({
  page,
}) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees") return route.fulfill({ json: [] });
    if (path === "/payroll/runs")
      return route.fulfill({
        json: [
          {
            id: "run-2026-10",
            payroll_month: "2026-10",
            status: "calculated",
            employee_count: 1,
            total_gross: 50000,
            total_net: 42000,
          },
        ],
      });
    if (path === "/payroll/runs/run-2026-10/payslips")
      return route.fulfill({
        json: [
          {
            id: "slip-1",
            employee_code: "EMP-001",
            first_name: "Amina",
            last_name: "Example",
            gross_pay: 50000,
            paye: 4000,
            nssf: 1000,
            shif: 1500,
            housing_levy: 500,
            net_pay: 42000,
          },
        ],
      });
    if (path === "/payroll/runs/run-2026-10/statutory-report")
      return route.fulfill({
        json: {
          employees: 1,
          total_paye: 4000,
          total_shif: 1500,
          total_nssf_employee: 1000,
          total_nssf_employer: 1000,
          total_housing_employee: 500,
          total_housing_employer: 500,
          total_employer_cost: 52000,
        },
      });
    if (
      path === "/payroll/statutory-remittances" &&
      url.searchParams.get("payroll_run_id") === "run-2026-10"
    )
      return route.fulfill({
        json: [
          {
            id: "remit-1",
            agency_code: "AGENCY",
            agency_name: "Statutory Agency",
            amount_due: 4000,
            amount_paid: 0,
            outstanding_amount: 4000,
            status: "due",
            posted_payment_count: 0,
          },
        ],
      });
    return route.fulfill({
      status: 404,
      json: { error: `Unexpected API request: ${request.method()} ${path}` },
    });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/hr?tab=payroll");
  await expect(page.getByRole("heading", { name: "Human Resources" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Payroll" })).toHaveAttribute("data-state", "active");
  await expect(page.getByText("Statutory Agency")).toBeVisible();
  await expect(page.getByText("Amina Example")).toBeVisible();
  await expect(page.getByText("Total employer cost")).toBeVisible();
});
