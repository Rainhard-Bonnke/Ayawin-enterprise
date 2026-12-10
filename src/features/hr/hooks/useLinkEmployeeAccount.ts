import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

export function useLinkEmployeeAccount(token: string | null, userId?: string | number) {
  return useAction({
    mutationFn: (input: { employeeId: string; email: string }) => {
      if (!token) throw new Error("Authentication is required to link an employee account");
      return v1Api.hr.linkEmployeeAccount(token, input.employeeId, input.email);
    },
    invalidate: [queryKeys.hr.employees(userId)],
  });
}
