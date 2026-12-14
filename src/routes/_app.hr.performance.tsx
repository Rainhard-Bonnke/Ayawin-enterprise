import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/hr/performance")({
  component: () => <Navigate to="/hr" search={{ tab: "performance" }} replace />,
});
