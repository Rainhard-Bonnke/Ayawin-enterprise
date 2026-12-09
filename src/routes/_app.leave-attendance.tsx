import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/leave-attendance")({
  beforeLoad: () => {
    throw redirect({ to: "/hr", search: { tab: "leave" } as never });
  },
});
