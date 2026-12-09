// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useLinkEmployeeAccount } from "./useLinkEmployeeAccount";

afterEach(() => vi.restoreAllMocks());

describe("useLinkEmployeeAccount", () => {
  it("links an employee and invalidates the HR employee register", async () => {
    let linked = false;
    let reads = 0;
    const linkAccount = vi.spyOn(v1Api.hr, "linkEmployeeAccount").mockImplementation(async () => {
      linked = true;
      return { ok: true };
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        employees: useList(queryKeys.hr.employees("hr-admin"), async () => {
          reads += 1;
          return [{ id: "employee-1", has_user: linked }];
        }),
        link: useLinkEmployeeAccount("access-token", "hr-admin"),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.employees.data?.[0]?.has_user).toBe(false));
    await act(async () => {
      await result.current.link.mutateAsync({
        employeeId: "employee-1",
        email: "person@example.test",
      });
    });
    await waitFor(() => expect(result.current.employees.data?.[0]?.has_user).toBe(true));
    expect(linkAccount).toHaveBeenCalledWith("access-token", "employee-1", "person@example.test");
    expect(reads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
