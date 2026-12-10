// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useSelfServiceActions } from "./useSelfServiceActions";

describe("useSelfServiceActions", () => {
  it("routes self-service writes through mutations and refreshes the workspace", async () => {
    let revision = 0;
    const leave = vi.spyOn(v1Api.hr, "requestSelfLeave").mockImplementation(async () => { revision += 1; return {}; });
    const encash = vi.spyOn(v1Api.hr, "encashSelfLeaveBalance").mockImplementation(async () => { revision += 1; return {}; });
    const claim = vi.spyOn(v1Api.hr, "submitSelfClaim").mockImplementation(async () => { revision += 1; return {}; });
    const profile = vi.spyOn(v1Api.hr, "submitSelfProfileChangeRequest").mockImplementation(async () => { revision += 1; return {}; });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    let reads = 0;
    const { result } = renderHook(() => ({
      workspace: useList(queryKeys.hr.selfService("employee-1"), async () => { reads += 1; return revision; }),
      actions: useSelfServiceActions("token", "employee-1"),
    }), { wrapper });
    await waitFor(() => expect(result.current.workspace.data).toBe(0));
    await act(async () => {
      await result.current.actions.requestLeave.mutateAsync({ leave_type_id: "leave-1", start_date: "2026-11-20", end_date: "2026-11-20", days_requested: 1, reason: "Personal" });
      await result.current.actions.encashLeave.mutateAsync({ leaveTypeId: "leave-1", days: 1 });
      await result.current.actions.submitClaim.mutateAsync({ claim_date: "2026-11-16", description: "Travel", category: "GENERAL", currency_code: "KES", total_amount: 800 });
      await result.current.actions.requestProfileChange.mutateAsync({ field_name: "phone", new_value: "+254700000000" });
    });
    await waitFor(() => expect(result.current.workspace.data).toBe(4));
    expect(leave).toHaveBeenCalledWith("token", expect.objectContaining({ leave_type_id: "leave-1" }));
    expect(encash).toHaveBeenCalledWith("token", "leave-1", 1);
    expect(claim).toHaveBeenCalledWith("token", expect.objectContaining({ total_amount: 800 }));
    expect(profile).toHaveBeenCalledWith("token", expect.objectContaining({ field_name: "phone" }));
    expect(reads).toBeGreaterThanOrEqual(5);
    client.clear();
  });
});
