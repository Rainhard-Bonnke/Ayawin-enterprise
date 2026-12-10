// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useHrPayrollActions } from "./useHrPayrollActions";

describe("useHrPayrollActions", () => {
  it("uses mutations for payroll lifecycle actions and refreshes runs and detail", async () => {
    let revision = 0;
    const create = vi.spyOn(v1Api.hr, "createPayrollRun").mockImplementation(async () => { revision += 1; return { id: "run-1", payroll_month: "2026-10", status: "draft" }; });
    const approve = vi.spyOn(v1Api.hr, "approvePayrollRun").mockImplementation(async () => { revision += 1; return {}; });
    const lock = vi.spyOn(v1Api.hr, "lockPayrollRun").mockImplementation(async () => { revision += 1; return {}; });
    const post = vi.spyOn(v1Api.hr, "postPayrollRun").mockImplementation(async () => { revision += 1; return { ok: true }; });
    const release = vi.spyOn(v1Api.hr, "releasePayrollRun").mockImplementation(async () => { revision += 1; return {}; });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    let runReads = 0;
    let detailReads = 0;
    const { result } = renderHook(() => ({
      runs: useList(queryKeys.hr.payrollRuns(), async () => { runReads += 1; return revision; }),
      detail: useList(queryKeys.hr.payrollDetail("run-1"), async () => { detailReads += 1; return revision; }),
      actions: useHrPayrollActions("token", "run-1"),
    }), { wrapper });
    await waitFor(() => expect(result.current.runs.data).toBe(0));
    await waitFor(() => expect(result.current.detail.data).toBe(0));
    await act(async () => {
      await result.current.actions.createRun.mutateAsync("2026-10");
      await result.current.actions.approveRun.mutateAsync(undefined);
      await result.current.actions.lockRun.mutateAsync(undefined);
      await result.current.actions.postRun.mutateAsync(undefined);
      await result.current.actions.releaseRun.mutateAsync(undefined);
    });
    await waitFor(() => expect(result.current.runs.data).toBe(5));
    await waitFor(() => expect(result.current.detail.data).toBe(5));
    expect(create).toHaveBeenCalledWith("token", "2026-10");
    expect(approve).toHaveBeenCalledWith("token", "run-1");
    expect(lock).toHaveBeenCalledWith("token", "run-1");
    expect(post).toHaveBeenCalledWith("token", "run-1");
    expect(release).toHaveBeenCalledWith("token", "run-1");
    expect(runReads).toBeGreaterThanOrEqual(6);
    expect(detailReads).toBeGreaterThanOrEqual(5);
    client.clear();
  });
});
