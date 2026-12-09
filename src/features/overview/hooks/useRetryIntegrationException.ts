import { v1Api } from "@/lib/api-v1";
import type { DashboardSummary } from "@/lib/api-types";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

type IntegrationException = Pick<
  DashboardSummary["integrationExceptions"][number],
  "id" | "type" | "source_id"
>;

export function useRetryIntegrationException(token: string | null, userId?: string | number) {
  return useAction({
    mutationFn: async (exception: IntegrationException) => {
      if (!token) throw new Error("Authentication is required to retry an integration event");
      if (exception.type === "etims_invoice") {
        await v1Api.platform.retryEtimsInvoice(token, exception.source_id);
        return;
      }
      await v1Api.platform.retryEtimsEvent(token, exception.id);
    },
    invalidate: [queryKeys.dashboard.summary(userId)],
  });
}
