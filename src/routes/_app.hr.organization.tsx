import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/hr/organization")({
  component: () => <Navigate to="/hr" search={{ tab: "organisation" }} replace />,
});
