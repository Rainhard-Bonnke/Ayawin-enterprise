import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-stock-manager",
  email: "stock-manager@example.test",
  username: "stock-manager",
  role_name: "Sales Manager",
  permissions: withRegistryPermissions("Sales Manager", ["fleet.load", "fleet.count", "fleet.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("authorized Sales Manager creates a vehicle and refreshes the driver stock workspace", async ({ page }) => {
  let createPayload: Record<string, unknown> | undefined;
  let locationReads = 0;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST")
      return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/inventory/fleet/locations") {
      locationReads += 1;
      return route.fulfill({ json: createPayload ? [{ id: "vehicle-1", code: "VAN-01", name: "Nairobi van", vehicle_registration: "KDA 123A", location_type: "vehicle", driver_name: "Test Driver" }] : [] });
    }
    if (path === "/inventory/fleet/stocktakes" || path === "/inventory/fleet/vehicle-stock" || path === "/inventory/fleet/items")
      return route.fulfill({ json: [] });
    if (path === "/inventory/fleet/drivers")
      return route.fulfill({ json: [{ id: "driver-1", full_name: "Test Driver", email: "driver@example.test" }] });
    if (path === "/inventory/fleet/vehicles" && request.method() === "POST") {
      createPayload = request.postDataJSON() as Record<string, unknown>;
      return route.fulfill({ json: { id: "vehicle-1", ...createPayload, location_type: "vehicle" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/driver-stock");
  await expect(page.getByRole("heading", { name: "Driver & Warehouse Stock" })).toBeVisible();
  await page.getByPlaceholder("VAN-01").fill("VAN-01");
  await page.getByPlaceholder("Nairobi delivery van 1").fill("Nairobi van");
  await page.getByPlaceholder("KDA 123A").fill("KDA 123A");
  await page.getByRole("combobox").filter({ hasText: "Select driver" }).click();
  await page.getByRole("option", { name: /Test Driver/ }).click();
  await page.getByRole("button", { name: "Create vehicle location" }).click();
  await expect(page.getByText("Nairobi van")).toBeVisible();
  expect(createPayload).toMatchObject({ code: "VAN-01", name: "Nairobi van", vehicle_registration: "KDA 123A", assigned_driver_user_id: "driver-1" });
  expect(locationReads).toBeGreaterThan(1);
  expect(await new AxeBuilder({ page }).analyze()).toMatchObject({ violations: [] });
  expect(errors).toEqual([]);
});
