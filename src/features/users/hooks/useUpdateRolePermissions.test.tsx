// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUpdateRolePermissions } from "./useUpdateRolePermissions";

afterEach(() => vi.restoreAllMocks());

describe("useUpdateRolePermissions", () => {
  it("saves permission codes and invalidates the user's role query", async () => {
    let rolePermissions = ["sales.view"];
    let reads = 0;
    vi.spyOn(v1Api.roles, "updatePermissions").mockImplementation(async (_token, _roleId, codes) => {
      rolePermissions = codes;
      return { ok: true };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const queryKey = queryKeys.users.roles("manager");
    const { result } = renderHook(() => ({
      roles: useList(queryKey, async () => { reads += 1; return rolePermissions; }),
      save: useUpdateRolePermissions("test-access-token", "manager"),
    }), { wrapper });

    await waitFor(() => expect(result.current.roles.data).toEqual(["sales.view"]));
    await act(async () => {
      await result.current.save.mutateAsync({ roleId: "sales-role", permissionCodes: ["sales.view", "sales.order.create"] });
    });
    await waitFor(() => expect(result.current.roles.data).toEqual(["sales.view", "sales.order.create"]));
    expect(result.current.save.data?.ok).toBe(true);
    expect(reads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
