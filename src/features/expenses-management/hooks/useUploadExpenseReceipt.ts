import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

export function useUploadExpenseReceipt(token: string) {
  return useAction({
    mutationFn: ({ claimId, file }: { claimId: string; file: File }) =>
      v1Api.expenses.uploadReceipt(token, claimId, {
        file,
        file_name: file.name,
        content_type: file.type,
      }),
    invalidate: [queryKeys.expenses.summary()],
  });
}
