import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

export function useUserAdministrationActions(token: string | null, userId?: string | number) {
  const createRole = useAction({
    mutationFn: (payload: Parameters<typeof v1Api.roles.create>[1]) => {
      if (!token) throw new Error("Authentication is required to create a role");
      return v1Api.roles.create(token, payload);
    },
    invalidate: [queryKeys.users.roles(userId)],
  });
  const deactivateUser = useAction({
    mutationFn: (targetUserId: string | number) => {
      if (!token) throw new Error("Authentication is required to deactivate a user");
      return v1Api.users.update(token, targetUserId, { status: "inactive" });
    },
    invalidate: [queryKeys.users.list()],
  });
  const setupMfa = useAction({
    mutationFn: (password: string) => {
      if (!token) throw new Error("Authentication is required to set up MFA");
      return v1Api.auth.setupMfa(token, password);
    },
  });
  const verifyMfa = useAction({
    mutationFn: (otp: string) => {
      if (!token) throw new Error("Authentication is required to verify MFA");
      return v1Api.auth.verifyMfa(token, otp);
    },
    invalidate: [queryKeys.users.list()],
  });

  return { createRole, deactivateUser, setupMfa, verifyMfa };
}
