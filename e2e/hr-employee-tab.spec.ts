import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-employee-officer",
  email: "hr.employee@example.test",
  username: "hr.employee",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR employee deep link preserves the employee search filter", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees")
      return route.fulfill({
        json: [
          {
            id: "EMP-001",
            full_name: "Amina Example",
            department: "Sales",
            job_title: "Sales Representative",
            basic_salary: 50000,
            status: "active",
          },
          {
            id: "EMP-002",
            full_name: "Brian Example",
            department: "Finance",
            job_title: "Accountant",
            basic_salary: 60000,
            status: "active",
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
  await page.goto("/hr?tab=employees&q=Amina");
  await expect(page.getByRole("heading", { name: "Human Resources" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Employees" })).toHaveAttribute(
    "data-state",
    "active",
  );
  await expect(page.getByRole("cell", { name: "Amina Example" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Brian Example" })).toHaveCount(0);
});
