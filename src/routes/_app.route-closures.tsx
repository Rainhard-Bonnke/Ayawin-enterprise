import { createFileRoute } from "@tanstack/react-router";
import { RouteClosuresPage } from "@/features/route-closures/page";

export const Route = createFileRoute("/_app/route-closures")({
  component: RouteClosuresPage,
  head: () => ({ meta: [{ title: "Route Closures - Ayawin Stock Solution" }] }),
});
