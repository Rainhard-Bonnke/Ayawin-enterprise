import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-leave-officer",
  email: "hr.leave@example.test",
  username: "hr.leave",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR leave deep link displays the live leave register", async ({ page }) => {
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
    if (path === "/hr/leave-applications")
      return route.fulfill({
        json: [
          {
            id: "leave-1",
            first_name: "Amina",
            last_name: "Example",
            leave_type_name: "Annual leave",
            start_date: "2026-11-20",
            end_date: "2026-11-24",
            days_requested: 3,
            status: "pending",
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
  await page.goto("/hr?tab=leave");
  await expect(page.getByRole("heading", { name: "Human Resources" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Leave" })).toHaveAttribute("data-state", "active");
  await expect(page.getByRole("cell", { name: "Amina Example" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Annual leave" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "pending", exact: true })).toBeVisible();

  await page.goto("/leave-attendance");
  await expect(page).toHaveURL(/\/hr\?tab=leave$/);
  await expect(page.getByRole("tab", { name: "Leave" })).toHaveAttribute("data-state", "active");
});
