import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/hr/discipline")({
  component: () => <Navigate to="/hr" search={{ tab: "discipline" }} replace />,
});
