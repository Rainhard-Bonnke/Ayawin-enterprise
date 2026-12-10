import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

export function useHrPayrollActions(token: string, runId?: string) {
  const invalidate = [
    queryKeys.hr.payrollRuns(),
    queryKeys.hr.payrollDetail(runId ?? "none"),
  ];
  return {
    createRun: useAction({
      mutationFn: (month: string) => v1Api.hr.createPayrollRun(token, month),
      invalidate: [queryKeys.hr.payrollRuns()],
    }),
    approveRun: useAction({
      mutationFn: () => v1Api.hr.approvePayrollRun(token, runId!),
      invalidate,
    }),
    lockRun: useAction({
      mutationFn: () => v1Api.hr.lockPayrollRun(token, runId!),
      invalidate,
    }),
    postRun: useAction({
      mutationFn: () => v1Api.hr.postPayrollRun(token, runId!),
      invalidate,
    }),
    releaseRun: useAction({
      mutationFn: () => v1Api.hr.releasePayrollRun(token, runId!),
      invalidate,
    }),
  };
}
