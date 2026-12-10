import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

export function useUpdateRolePermissions(token: string | null, userId?: string | number) {
  return useAction({
    mutationFn: (input: { roleId: string; permissionCodes: string[] }) => {
      if (!token) throw new Error("Authentication is required to update role permissions");
      return v1Api.roles.updatePermissions(token, input.roleId, input.permissionCodes);
    },
    invalidate: [queryKeys.users.roles(userId)],
  });
}
