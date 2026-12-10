// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUpdateSupplierResidency } from "./useUpdateSupplierResidency";

afterEach(() => vi.restoreAllMocks());

describe("useUpdateSupplierResidency", () => {
  it("saves evidence and invalidates the payables snapshot", async () => {
    let residency = "resident";
    let reads = 0;
    vi.spyOn(v1Api.tax, "updateVendorResidency").mockImplementation(
      async (_token, _vendorId, payload) => {
        residency = payload.tax_residency;
        return { id: "vendor-1", tax_residency: residency } as never;
      },
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        snapshot: useList(queryKeys.payables.snapshot(), async () => {
          reads += 1;
          return residency;
        }),
        update: useUpdateSupplierResidency("access-token"),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.snapshot.data).toBe("resident"));
    await act(async () => {
      await result.current.update.mutateAsync({
        vendorId: "vendor-1",
        tax_residency: "non_resident",
        evidence_reference: "supplier-certificate-2026",
      });
    });
    await waitFor(() => expect(result.current.snapshot.data).toBe("non_resident"));
    expect(reads).toBeGreaterThanOrEqual(2);
    expect(result.current.update.data?.tax_residency).toBe("non_resident");
    client.clear();
  });
});
