// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUserAdministrationActions } from "./useUserAdministrationActions";

afterEach(() => vi.restoreAllMocks());

describe("useUserAdministrationActions", () => {
  it("invalidates user and role lists and wraps MFA actions", async () => {
    let users = [{ id: "user-1", status: "active" }];
    let roles = [{ id: "role-1", name: "Existing role" }];
    let userReads = 0;
    let roleReads = 0;
    vi.spyOn(v1Api.users, "list").mockImplementation(async () => {
      userReads += 1;
      return users;
    });
    vi.spyOn(v1Api.roles, "list").mockImplementation(async () => {
      roleReads += 1;
      return roles as never;
    });
    vi.spyOn(v1Api.roles, "create").mockImplementation(async (_token, payload) => {
      const role = { id: "role-2", name: payload.name };
      roles = [...roles, role];
      return role;
    });
    vi.spyOn(v1Api.users, "update").mockImplementation(async (_token, id) => {
      users = users.map((user) => (user.id === id ? { ...user, status: "inactive" } : user));
      return users[0] as never;
    });
    vi.spyOn(v1Api.auth, "setupMfa").mockResolvedValue({
      secret: "test-setup-secret",
      otpauth_url: "otpauth://totp/test",
    });
    vi.spyOn(v1Api.auth, "verifyMfa").mockResolvedValue({
      ok: true,
      mfa_enabled: true,
      recovery_codes: ["test-recovery-code"],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        users: useList([...queryKeys.users.list(), "admin"], () =>
          v1Api.users.list("access-token"),
        ),
        roles: useList(queryKeys.users.roles("admin"), () => v1Api.roles.list("access-token")),
        actions: useUserAdministrationActions("access-token", "admin"),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.users.data?.[0]?.status).toBe("active"));
    await waitFor(() => expect(result.current.roles.data).toHaveLength(1));
    await act(async () => {
      await result.current.actions.createRole.mutateAsync({ name: "Finance Reviewer" });
    });
    await waitFor(() => expect(result.current.roles.data).toHaveLength(2));

    await act(async () => {
      await result.current.actions.deactivateUser.mutateAsync("user-1");
    });
    await waitFor(() => expect(result.current.users.data?.[0]?.status).toBe("inactive"));

    let setup: { secret: string; otpauth_url: string } | undefined;
    let verification: { ok: boolean; mfa_enabled: boolean; recovery_codes: string[] } | undefined;
    await act(async () => {
      setup = await result.current.actions.setupMfa.mutateAsync("test-password");
      verification = await result.current.actions.verifyMfa.mutateAsync("123456");
    });
    expect(setup?.secret).toBe("test-setup-secret");
    expect(verification?.mfa_enabled).toBe(true);
    expect(userReads).toBeGreaterThanOrEqual(2);
    expect(roleReads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
