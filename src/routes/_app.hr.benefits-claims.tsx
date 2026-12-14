import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/hr/benefits-claims")({
  component: () => <Navigate to="/hr" search={{ tab: "benefits" }} replace />,
});
