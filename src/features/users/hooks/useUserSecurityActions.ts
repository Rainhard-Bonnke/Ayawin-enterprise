import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

export function useUserSecurityActions(token: string | null, userId?: string | number) {
  const invalidate = [queryKeys.users.security(userId)];
  const createAllowlist = useAction({
    mutationFn: (payload: Parameters<typeof v1Api.users.createIpWhitelist>[1]) => {
      if (!token) throw new Error("Authentication is required to add an IP allowlist rule");
      return v1Api.users.createIpWhitelist(token, payload);
    },
    invalidate,
  });
  const deleteAllowlist = useAction({
    mutationFn: (ruleId: string) => {
      if (!token) throw new Error("Authentication is required to remove an IP allowlist rule");
      return v1Api.users.deleteIpWhitelist(token, ruleId);
    },
    invalidate,
  });
  const revokeSession = useAction({
    mutationFn: (sessionId: string) => {
      if (!token) throw new Error("Authentication is required to revoke a session");
      return v1Api.users.revokeSession(token, sessionId);
    },
    invalidate,
  });

  return { createAllowlist, deleteAllowlist, revokeSession };
}
