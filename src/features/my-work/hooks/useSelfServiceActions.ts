import { v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";

type LeaveRequest = Parameters<typeof v1Api.hr.requestSelfLeave>[1];
type SelfClaim = Parameters<typeof v1Api.hr.submitSelfClaim>[1];
type ProfileChange = Parameters<typeof v1Api.hr.submitSelfProfileChangeRequest>[1];

export function useSelfServiceActions(token: string, userId?: string | number) {
  const invalidate = [queryKeys.hr.selfService(userId)];
  return {
    requestLeave: useAction({
      mutationFn: (body: LeaveRequest) => v1Api.hr.requestSelfLeave(token, body),
      invalidate,
    }),
    encashLeave: useAction({
      mutationFn: ({ leaveTypeId, days }: { leaveTypeId: string; days: number }) =>
        v1Api.hr.encashSelfLeaveBalance(token, leaveTypeId, days),
      invalidate,
    }),
    submitClaim: useAction({
      mutationFn: (body: SelfClaim) => v1Api.hr.submitSelfClaim(token, body),
      invalidate,
    }),
    requestProfileChange: useAction({
      mutationFn: (body: ProfileChange) => v1Api.hr.submitSelfProfileChangeRequest(token, body),
      invalidate,
    }),
  };
}
