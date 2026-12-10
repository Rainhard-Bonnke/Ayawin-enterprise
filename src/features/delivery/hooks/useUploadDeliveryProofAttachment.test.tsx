// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUploadDeliveryProofAttachment } from "./useUploadDeliveryProofAttachment";

describe("useUploadDeliveryProofAttachment", () => {
  it("uploads proof and refreshes the delivery register", async () => {
    let revision = 0;
    const upload = vi.spyOn(v1Api.sales, "uploadDeliveryProofAttachment").mockImplementation(async () => {
      revision += 1;
      return { id: "attachment-1" };
    });
    let reads = 0;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => ({
      register: useList(queryKeys.deliveries.list("user-1"), async () => {
        reads += 1;
        return revision;
      }),
      upload: useUploadDeliveryProofAttachment("token", "user-1"),
    }), { wrapper });

    await waitFor(() => expect(result.current.register.data).toBe(0));
    const file = new File(["proof"], "delivery-proof.jpg", { type: "image/jpeg" });
    await act(async () => {
      await result.current.upload.mutateAsync({ deliveryId: "delivery-1", file });
    });
    await waitFor(() => expect(result.current.register.data).toBe(1));
    expect(upload).toHaveBeenCalledWith("token", "delivery-1", file);
    expect(reads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
