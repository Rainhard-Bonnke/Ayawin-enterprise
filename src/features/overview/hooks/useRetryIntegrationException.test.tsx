// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useRetryIntegrationException } from "./useRetryIntegrationException";

afterEach(() => vi.restoreAllMocks());

describe("useRetryIntegrationException", () => {
  it("retries invoice exceptions and invalidates the dashboard summary", async () => {
    let exceptionStatus = "failed";
    let reads = 0;
    const retryInvoice = vi
      .spyOn(v1Api.platform, "retryEtimsInvoice")
      .mockImplementation(async () => {
        exceptionStatus = "pending";
        return { ok: true, invoice_id: "invoice-1", status: "queued" };
      });
    const retryEvent = vi.spyOn(v1Api.platform, "retryEtimsEvent");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        summary: useList(queryKeys.dashboard.summary("admin"), async () => {
          reads += 1;
          return { exceptionStatus };
        }),
        retry: useRetryIntegrationException("access-token", "admin"),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.summary.data?.exceptionStatus).toBe("failed"));
    await act(async () => {
      await result.current.retry.mutateAsync({
        id: "exception-1",
        type: "etims_invoice",
        source_id: "invoice-1",
      });
    });
    await waitFor(() => expect(result.current.summary.data?.exceptionStatus).toBe("pending"));
    expect(retryInvoice).toHaveBeenCalledWith("access-token", "invoice-1");
    expect(retryEvent).not.toHaveBeenCalled();
    expect(reads).toBeGreaterThanOrEqual(2);
    client.clear();
  });

  it("routes non-invoice retries through the event endpoint", async () => {
    const retryEvent = vi.spyOn(v1Api.platform, "retryEtimsEvent").mockResolvedValue({
      ok: true,
      event_id: "event-1",
      status: "queued",
    });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useRetryIntegrationException("access-token", "admin"), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: "event-1",
        type: "etims_event",
        source_id: "event-1",
      });
    });
    expect(retryEvent).toHaveBeenCalledWith("access-token", "event-1");
    client.clear();
  });
});
