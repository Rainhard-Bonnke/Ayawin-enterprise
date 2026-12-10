import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";

export function useCreateUserInvite(token: string | null) {
  return useAction({
    mutationFn: (payload: Parameters<typeof v1Api.users.create>[1]) => {
      if (!token) throw new Error("Authentication is required to create a user");
      return v1Api.users.create(token, payload);
    },
    invalidate: [queryKeys.users.list()],
  });
}
