import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

export function useUploadDeliveryProofAttachment(token: string, userId?: string | number) {
  return useAction({
    mutationFn: ({ deliveryId, file }: { deliveryId: string; file: File }) =>
      v1Api.sales.uploadDeliveryProofAttachment(token, deliveryId, file),
    invalidate: [queryKeys.deliveries.list(userId)],
  });
}
