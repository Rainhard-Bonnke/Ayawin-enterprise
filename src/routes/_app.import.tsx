import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/import")({
  component: ImportRoute,
  head: () => ({ meta: [{ title: "Import - Ayawin Stock Solution" }] }),
});

function ImportRoute() {
  return <Navigate to="/master-data" search={{ tab: "import" }} replace />;
}
