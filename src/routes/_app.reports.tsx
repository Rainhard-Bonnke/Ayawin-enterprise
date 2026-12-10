import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/features/reports/page";

export const Route = createFileRoute("/_app/reports")({
  component: ReportsPage,
  head: () => ({ meta: [{ title: "Reports & Analytics - Ayawin Stock Solution" }] }),
});
