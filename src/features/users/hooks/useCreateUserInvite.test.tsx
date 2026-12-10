// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useCreateUserInvite } from "./useCreateUserInvite";

afterEach(() => vi.restoreAllMocks());

describe("useCreateUserInvite", () => {
  it("creates an invite and invalidates the shared users list query", async () => {
    let currentUsers = [{ id: "existing-user", username: "existing" }];
    let listReads = 0;
    vi.spyOn(v1Api.users, "create").mockImplementation(async (_token, payload) => {
      const created = { id: "new-user", username: payload.username, full_name: payload.full_name, email: payload.email, role: payload.role };
      currentUsers = [...currentUsers, created];
      return created as never;
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const key = [...queryKeys.users.list(), "manager"];
    const { result } = renderHook(() => {
      const list = useList(key, async () => { listReads += 1; return currentUsers; });
      const create = useCreateUserInvite("test-access-token");
      return { list, create };
    }, { wrapper });

    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    await act(async () => {
      await result.current.create.mutateAsync({ username: "new.user", full_name: "New User", email: "new@example.test", role: "Sales Rep", password: "test-password" });
    });

    await waitFor(() => expect(result.current.list.data).toHaveLength(2));
    expect(result.current.create.data?.username).toBe("new.user");
    expect(listReads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
