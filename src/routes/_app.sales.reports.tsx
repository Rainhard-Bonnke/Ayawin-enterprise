import { createFileRoute } from "@tanstack/react-router";
import { SalesReportsPage } from "@/features/sales/reports/SalesReportsPage";

export const Route = createFileRoute("/_app/sales/reports")({
  component: SalesReportsPage,
  head: () => ({ meta: [{ title: "Sales Reports - Ayawin Stock Solution" }] }),
});
