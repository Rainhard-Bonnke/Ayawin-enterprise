import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-recruitment-officer",
  email: "hr.recruitment@example.test",
  username: "hr.recruitment",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR recruitment deep link displays requisition and pipeline summaries", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees") return route.fulfill({ json: [] });
    if (path === "/hr/recruitment/requisitions")
      return route.fulfill({
        json: [
          {
            id: "req-1",
            requisition_no: "REQ-2026-001",
            department_id: "Sales",
            headcount_needed: 2,
            urgency: "high",
            status: "open",
          },
        ],
      });
    if (path === "/hr/recruitment/vacancies")
      return route.fulfill({ json: [{ id: "vacancy-1", status: "open" }] });
    if (path === "/hr/recruitment/candidates")
      return route.fulfill({ json: [{ id: "candidate-1" }] });
    return route.fulfill({
      status: 404,
      json: { error: `Unexpected API request: ${request.method()} ${path}` },
    });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/hr?tab=recruitment");
  await expect(page.getByRole("heading", { name: "Human Resources" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Recruitment" })).toHaveAttribute(
    "data-state",
    "active",
  );
  await expect(page.getByText("Requisitions", { exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "REQ-2026-001" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Sales" })).toBeVisible();
  await expect(page.getByText("Open roles", { exact: true }).locator("..")).toBeVisible();
});
