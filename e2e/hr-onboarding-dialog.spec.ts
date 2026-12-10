import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

const user = {
  id: "uat-hr-onboarding-officer",
  email: "hr.onboarding@example.test",
  username: "hr.onboarding",
  role_name: "HR Officer",
  permissions: withRegistryPermissions("HR Officer", ["hr.view"]),
};
const token = `test.${Buffer.from(JSON.stringify({ ...user, sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;

test("HR onboarding opens an employee checklist and saves checklist progress", async ({ page }) => {
  let savedBody: Record<string, unknown> | undefined;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") return route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    if (path === "/auth/refresh" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token" } });
    if (path === "/auth/login" && request.method() === "POST") return route.fulfill({ json: { access_token: token, csrf_token: "uat-csrf-token", user } });
    if (path === "/auth/me") return route.fulfill({ json: user });
    if (path === "/hr/employees") return route.fulfill({ json: [{ id: "EMP-001", full_name: "Amina Example", department: "Sales", job_title: "Sales Representative", basic_salary: 50000, status: "active" }] });
    if (path === "/hr/employees/EMP-001/onboarding" && request.method() === "GET") return route.fulfill({ json: { checklist: { id_verification: false, contract_signed: true } } });
    if (path === "/hr/employees/EMP-001/documents" && request.method() === "GET") return route.fulfill({ json: [{ id: "doc-1", document_type: "Contract", document_name: "Signed contract", status: "active" }] });
    if (path === "/hr/employees/EMP-001/onboarding" && request.method() === "PUT") {
      savedBody = request.postDataJSON() as Record<string, unknown>;
      return route.fulfill({ json: { id: "EMP-001", status: "in_progress" } });
    }
    return route.fulfill({ status: 404, json: { error: `Unexpected API request: ${request.method()} ${path}` } });
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill(user.email);
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/hr?tab=employees");
  await page.getByRole("button", { name: "Onboarding" }).click();
  await expect(page.getByRole("dialog").getByText("Employee onboarding")).toBeVisible();
  await expect(page.getByText("Signed contract")).toBeVisible();
  await page.getByRole("checkbox", { name: "id verification" }).check();
  await page.getByRole("button", { name: "Save checklist" }).click();
  await expect.poll(() => savedBody).toEqual({
    checklist: { id_verification: true, contract_signed: true },
    document_metadata: [{ id: "doc-1", document_type: "Contract", document_name: "Signed contract", status: "active" }],
    status: "completed",
  });
});
