import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/hr/training")({
  component: () => <Navigate to="/hr" search={{ tab: "training" }} replace />,
});
