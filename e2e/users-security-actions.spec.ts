import { expect, test } from "@playwright/test";
import { withRegistryPermissions } from "./registry-permissions";

function token() {
  const payload = Buffer.from(
    JSON.stringify({
      sub: "uat-platform-admin",
      email: "platform.admin@example.test",
      role_name: "System Administrator",
      permissions: withRegistryPermissions("System Administrator", ["users.view", "users.edit", "users.create"]),
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString("base64url");
  return `test.${payload}.signature`;
}

test("user security actions refresh the allowlist and active-session registers", async ({
  page,
}) => {
  const access = token();
  let users: Array<Record<string, unknown>> = [];
  let allowlist: Array<{ id: string; cidr: string; description?: string }> = [];
  let sessions = [
    {
      id: "session-1",
      username: "platform.admin",
      full_name: "Platform Admin",
      email: "platform.admin@example.test",
      session_type: "user",
      user_agent: "UAT browser",
      ip_address: "192.168.1.8",
    },
  ];

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, "");
    if (path === "/auth/csrf") {
      await route.fulfill({ json: { csrf_token: "uat-csrf-token" } });
    } else if (path === "/auth/refresh" && request.method() === "POST") {
      await route.fulfill({ json: { access_token: access, csrf_token: "uat-csrf-token" } });
    } else if (path === "/auth/login" && request.method() === "POST") {
      await route.fulfill({
        json: {
          access_token: access,
          csrf_token: "uat-csrf-token",
          user: {
            id: "uat-platform-admin",
            email: "platform.admin@example.test",
            username: "platform.admin",
            role_name: "System Administrator",
            permissions: withRegistryPermissions("System Administrator", ["users.view", "users.edit", "users.create"]),
          },
        },
      });
    } else if (path === "/auth/me") {
      await route.fulfill({
        json: {
          id: "uat-platform-admin",
          email: "platform.admin@example.test",
          username: "platform.admin",
          role_name: "System Administrator",
          permissions: withRegistryPermissions("System Administrator", ["users.view", "users.edit", "users.create"]),
        },
      });
    } else if (path === "/users" && request.method() === "GET") {
      await route.fulfill({ json: users });
    } else if (path === "/users" && request.method() === "POST") {
      const payload = request.postDataJSON() as Record<string, unknown>;
      const created = {
        id: "invited-user",
        ...payload,
        role_name: payload.role,
        status: "active",
        mfa_enabled: false,
      };
      users = [...users, created];
      await route.fulfill({ status: 201, json: created });
    } else if (path === "/roles" && request.method() === "GET") {
      await route.fulfill({
        json: [{ id: "role-admin", name: "System Administrator", permissions: [] }],
      });
    } else if (path === "/roles/permissions") {
      await route.fulfill({ json: [] });
    } else if (path === "/users/security/ip-whitelist" && request.method() === "GET") {
      await route.fulfill({ json: allowlist });
    } else if (path === "/users/security/ip-whitelist" && request.method() === "POST") {
      const payload = request.postDataJSON() as { cidr: string; description?: string };
      allowlist = [{ id: "rule-1", ...payload }];
      await route.fulfill({ json: allowlist[0] });
    } else if (path === "/users/security/ip-whitelist/rule-1" && request.method() === "DELETE") {
      allowlist = [];
      await route.fulfill({ status: 204, body: "" });
    } else if (path === "/users/security/sessions" && request.method() === "GET") {
      await route.fulfill({ json: sessions });
    } else if (
      path === "/users/security/sessions/session-1/revoke" &&
      request.method() === "POST"
    ) {
      sessions = [];
      await route.fulfill({ json: { ok: true } });
    } else {
      await route.fulfill({
        status: 404,
        json: { error: `Unexpected API request: ${request.method()} ${path}` },
      });
    }
  });

  await page.goto("/login");
  await page.getByLabel("Email or username").fill("platform.admin@example.test");
  await page.getByLabel("Password").fill("uat-password");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.goto("/users");
  await expect(page.getByRole("heading", { name: "Users & Access Control" })).toBeVisible();

  await page.getByRole("button", { name: "Invite User" }).click();
  await page.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByText("Enter a username.")).toBeVisible();
  await page.getByLabel("Username").fill("sales.rep");
  await page.getByLabel("Full name").fill("Sales Representative");
  await page.getByLabel("Email").fill("sales.rep@example.test");
  await page.getByLabel("Phone").fill("0712345678");
  await page.getByLabel("Initial password").fill("uat-password");
  await page.getByRole("button", { name: "Create user" }).click();
  await expect(page.getByText("Sales Representative", { exact: true })).toBeVisible();

  await page.getByPlaceholder("10.36.0.0/16").fill("192.168.1.0/24");
  await page.getByRole("button", { name: "Add rule" }).click();
  await expect(page.getByText("192.168.1.0/24")).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("No IP allowlist rules configured for this company.")).toBeVisible();

  await expect(page.getByText("Platform Admin")).toBeVisible();
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("No active sessions for this company.")).toBeVisible();
});
