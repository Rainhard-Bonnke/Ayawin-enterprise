import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-lifecycle-approver",
  email: "hr.lifecycle@example.test",
  username: "hr.lifecycle",
  role_name: "HR Manager",
  permissions: withRegistryPermissions("HR Manager", ["hr.view", "hr.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR lifecycle history shows maker-checker controls and requires a decision note", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees") return route.fulfill({ json: [{ id: "EMP-001", full_name: "Amina Example", department: "Sales", job_title: "Sales Representative", basic_salary: 50000, status: "active" }] });
    if (path === "/hr/branches") return route.fulfill({ json: [] });
    if (path === "/hr/employees/EMP-001/lifecycle-events") return route.fulfill({ json: [{ id: "event-1", event_type: "promotion", status: "pending", effective_date: "2026-12-01", requested_values: { job_title: "Regional Sales Lead" } }] });
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/hr?tab=employees");
  await page.getByRole("button", { name: "History" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Employee lifecycle")).toBeVisible();
  await expect(dialog.getByText("promotion", { exact: true })).toBeVisible();
  await expect(dialog.getByText("job title: Regional Sales Lead")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Approve" })).toBeDisabled();
  await dialog.getByPlaceholder("Decision note").fill("Approved by HR manager");
  await expect(dialog.getByRole("button", { name: "Approve" })).toBeEnabled();
});
