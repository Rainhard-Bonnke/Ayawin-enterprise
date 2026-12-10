import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

type VehicleInput = Parameters<typeof v1Api.inventory.createVehicleLocation>[1];
type TransferInput = Parameters<typeof v1Api.inventory.dispatchTransfer>[1];
type CountLines = Parameters<typeof v1Api.inventory.submitStocktake>[2];

/** Driver stock mutations keep the workspace and transfer views in sync. */
export function useDriverStockActions(token: string, userId?: string | number) {
  const invalidate = [queryKeys.inventory.driverWorkspace(userId)];
  return {
    createVehicle: useAction({
      mutationFn: (input: VehicleInput) => v1Api.inventory.createVehicleLocation(token, input),
      invalidate,
    }),
    dispatchTransfer: useAction({
      mutationFn: (input: TransferInput) => v1Api.inventory.dispatchTransfer(token, input),
      invalidate: [...invalidate, queryKeys.inventory.transfers()],
    }),
    startStocktake: useAction({
      mutationFn: (input: { warehouseId: string; title: string }) =>
        v1Api.inventory.startStocktake(token, input.warehouseId, input.title),
      invalidate,
    }),
    submitStocktake: useAction({
      mutationFn: (input: { id: string; counts: CountLines }) =>
        v1Api.inventory.submitStocktake(token, input.id, input.counts),
      invalidate,
    }),
    reviewStocktake: useAction({
      mutationFn: (input: { id: string; decision: "approve" | "reject"; note?: string }) =>
        v1Api.inventory.reviewStocktake(token, input.id, input.decision, input.note),
      invalidate,
    }),
    reopenStocktake: useAction({
      mutationFn: (id: string) => v1Api.inventory.reopenStocktakeForRecount(token, id),
      invalidate,
    }),
  };
}
