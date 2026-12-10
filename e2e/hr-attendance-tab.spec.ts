import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-attendance-officer",
  email: "hr.attendance@example.test",
  username: "hr.attendance",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR attendance deep link loads the attendance register", async ({ page }) => {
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
    if (path === "/hr/attendance")
      return route.fulfill({
        json: [
          {
            id: "attendance-1",
            first_name: "Amina",
            last_name: "Example",
            department: "Sales",
            check_in: "08:05:00",
            check_out: "17:10:00",
            status: "present",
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
  await page.goto("/hr?tab=attendance");
  await expect(page.getByRole("heading", { name: "Human Resources" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Attendance" })).toHaveAttribute(
    "data-state",
    "active",
  );
  await expect(page.getByRole("cell", { name: "Amina Example" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Sales" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "08:05" })).toBeVisible();
});
