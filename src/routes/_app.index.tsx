import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/overview/page";

export const Route = createFileRoute("/_app/")({
  component: Dashboard,
  head: () => ({ meta: [{ title: "Dashboard - Ayawin Stock Solution" }] }),
});
