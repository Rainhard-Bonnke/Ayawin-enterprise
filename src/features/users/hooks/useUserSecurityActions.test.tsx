// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUserSecurityActions } from "./useUserSecurityActions";

afterEach(() => vi.restoreAllMocks());

describe("useUserSecurityActions", () => {
  it("invalidates the security register after allowlist and session actions", async () => {
    let rules: Array<{ id: string; cidr: string }> = [];
    let sessions = [{ id: "session-1" }];
    let reads = 0;
    vi.spyOn(v1Api.users, "listIpWhitelist").mockImplementation(async () => rules as never);
    vi.spyOn(v1Api.users, "listSessions").mockImplementation(async () => sessions as never);
    vi.spyOn(v1Api.users, "createIpWhitelist").mockImplementation(async (_token, payload) => {
      const created = { id: "rule-1", cidr: payload.cidr };
      rules = [...rules, created];
      return created as never;
    });
    vi.spyOn(v1Api.users, "deleteIpWhitelist").mockImplementation(async (_token, id) => {
      rules = rules.filter((rule) => rule.id !== id);
    });
    vi.spyOn(v1Api.users, "revokeSession").mockImplementation(async (_token, id) => {
      sessions = sessions.filter((session) => session.id !== id);
      return { ok: true };
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const key = queryKeys.users.security("admin");
    const { result } = renderHook(
      () => ({
        security: useList(key, async () => {
          reads += 1;
          const [allowlist, activeSessions] = await Promise.all([
            v1Api.users.listIpWhitelist("access-token"),
            v1Api.users.listSessions("access-token"),
          ]);
          return { allowlist, sessions: activeSessions };
        }),
        actions: useUserSecurityActions("access-token", "admin"),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.security.data?.sessions).toHaveLength(1));
    await act(async () => {
      await result.current.actions.createAllowlist.mutateAsync({
        cidr: "192.168.1.0/24",
        description: "Office network",
      });
    });
    await waitFor(() => expect(result.current.security.data?.allowlist).toHaveLength(1));

    await act(async () => {
      await result.current.actions.deleteAllowlist.mutateAsync("rule-1");
    });
    await waitFor(() => expect(result.current.security.data?.allowlist).toHaveLength(0));

    await act(async () => {
      await result.current.actions.revokeSession.mutateAsync("session-1");
    });
    await waitFor(() => expect(result.current.security.data?.sessions).toHaveLength(0));
    expect(reads).toBeGreaterThanOrEqual(4);
    expect(result.current.actions.revokeSession.data).toEqual({ ok: true });
    client.clear();
  });
});
