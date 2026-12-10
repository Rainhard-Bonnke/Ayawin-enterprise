import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

export function useSettingsActions(token: string, userId?: string | number) {
  const invalidate = [queryKeys.settings.workspace(userId)];
  return {
    initializeEtims: useAction({
      mutationFn: () => v1Api.integrations.initializeEtims(token, { environment: "sandbox" }),
      invalidate,
    }),
    testEtims: useAction({
      mutationFn: () => v1Api.integrations.testEtimsConnection(token, { environment: "sandbox" }),
      invalidate,
    }),
    rotateMpesaCallback: useAction({
      mutationFn: () => v1Api.integrations.rotateMpesaCallbackToken(token, { environment: "sandbox" }),
      invalidate,
    }),
    saveNotificationTemplate: useAction({
      mutationFn: ({ code, payload }: { code: string; payload: Record<string, unknown> }) =>
        v1Api.integrations.saveNotificationTemplate(token, code, payload),
      invalidate,
    }),
  };
}
