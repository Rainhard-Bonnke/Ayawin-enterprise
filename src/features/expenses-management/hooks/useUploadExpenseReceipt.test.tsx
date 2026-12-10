// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUploadExpenseReceipt } from "./useUploadExpenseReceipt";

describe("useUploadExpenseReceipt", () => {
  it("uploads a receipt and refreshes expense summary data", async () => {
    let version = 0;
    const upload = vi.spyOn(v1Api.expenses, "uploadReceipt").mockImplementation(async () => {
      version += 1;
      return { id: "receipt-1" };
    });
    let reads = 0;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => ({
      summary: useList(queryKeys.expenses.summary(), async () => {
        reads += 1;
        return version;
      }),
      upload: useUploadExpenseReceipt("token"),
    }), { wrapper });
    await waitFor(() => expect(result.current.summary.data).toBe(0));
    const file = new File(["receipt"], "receipt.pdf", { type: "application/pdf" });
    await act(async () => {
      await result.current.upload.mutateAsync({ claimId: "claim-1", file });
    });
    await waitFor(() => expect(result.current.summary.data).toBe(1));
    expect(upload).toHaveBeenCalledWith("token", "claim-1", {
      file,
      file_name: "receipt.pdf",
      content_type: "application/pdf",
    });
    expect(reads).toBeGreaterThanOrEqual(2);
    client.clear();
  });
});
