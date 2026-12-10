import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-fleet-manager",
  email: "fleet.manager@example.test",
  username: "fleet.manager",
  role_name: "Fleet Manager",
  permissions: withRegistryPermissions("Fleet Manager", ["fleet.view", "fleet.load", "fleet.count", "fleet.approve"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
const closure = {
  id: "closure-1",
  route_code: "NAIROBI-WEST",
  route_date: "2026-11-16",
  driver_user_id: "driver-1",
  driver_name: "A. Driver",
  status: "submitted",
  delivery_count: 4,
  proof_pending_count: 0,
  discrepancy_count: 1,
  invoice_value: 1250,
  matched_collection: 1200,
  declared_collection: 1200,
  collection_variance: 0,
};

test("reviewer must provide an exception note before approving a route close", async ({ page }) => {
  let reviewBody: Record<string, unknown> | undefined;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/inventory/fleet/drivers") return route.fulfill({ json: [{ id: "driver-1", full_name: "A. Driver", email: "driver@example.test" }] });
    if (path === "/sales/routes/closures" && request.method() === "GET") return route.fulfill({ json: [closure] });
    if (path === "/sales/routes/closures/closure-1/review" && request.method() === "POST") {
      reviewBody = request.postDataJSON();
      return route.fulfill({ json: { ...closure, status: "approved", review_note: reviewBody.note } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/route-closures");
  await expect(page.getByRole("heading", { name: "Route close register" })).toBeVisible();
  await expect(page.getByText("1 discrepancies")).toBeVisible();
  const approve = page.getByRole("button", { name: /Approve/ });
  await expect(approve).toBeDisabled();
  await page.getByLabel("Review note for NAIROBI-WEST").fill("Checked proof and cash report");
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect.poll(() => reviewBody).toEqual({ decision: "approve", note: "Checked proof and cash report" });
});
