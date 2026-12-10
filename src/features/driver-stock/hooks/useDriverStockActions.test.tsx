// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDriverStockActions } from "./useDriverStockActions";
import { queryKeys } from "@/lib/queryKeys";

const api = vi.hoisted(() => ({
  createVehicleLocation: vi.fn(),
  dispatchTransfer: vi.fn(),
  startStocktake: vi.fn(),
  submitStocktake: vi.fn(),
  reviewStocktake: vi.fn(),
  reopenStocktakeForRecount: vi.fn(),
}));

vi.mock("@/lib/api-v1", () => ({ v1Api: { inventory: api } }));

describe("useDriverStockActions", () => {
  it("invalidates the driver workspace after each successful write", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDriverStockActions("token", "driver-1"), { wrapper });
    api.createVehicleLocation.mockResolvedValueOnce({});
    await result.current.createVehicle.mutateAsync({
      code: "V1", name: "Van", vehicle_registration: "KDA 1A", assigned_driver_user_id: "driver-1",
    });
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.inventory.driverWorkspace("driver-1") }));
    invalidate.mockClear();
    api.dispatchTransfer.mockResolvedValueOnce({ ok: true, transfer_no: "TR-1", id: "t1" });
    await result.current.dispatchTransfer.mutateAsync({
      from_warehouse_id: "w1", to_warehouse_id: "v1", lines: [{ item_id: "i1", quantity: 1 }],
    });
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.inventory.driverWorkspace("driver-1") }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.inventory.transfers() });
    invalidate.mockClear();
    api.startStocktake.mockResolvedValueOnce({ id: "c1" });
    await result.current.startStocktake.mutateAsync({ warehouseId: "w1", title: "Count" });
    api.submitStocktake.mockResolvedValueOnce({});
    await result.current.submitStocktake.mutateAsync({ id: "c1", counts: [] });
    api.reviewStocktake.mockResolvedValueOnce({});
    await result.current.reviewStocktake.mutateAsync({ id: "c1", decision: "approve" });
    api.reopenStocktakeForRecount.mockResolvedValueOnce({});
    await result.current.reopenStocktake.mutateAsync("c1");
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.inventory.driverWorkspace("driver-1") }));
    expect(api.createVehicleLocation).toHaveBeenCalledWith("token", expect.objectContaining({ code: "V1" }));
    client.clear();
  });
});
