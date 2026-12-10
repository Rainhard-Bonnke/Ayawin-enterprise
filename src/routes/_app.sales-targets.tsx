import { createFileRoute } from "@tanstack/react-router";
import { SalesTargetsPage } from "@/features/sales/targets/SalesTargetsPage";

export const Route = createFileRoute("/_app/sales-targets")({
  component: SalesTargetsPage,
  head: () => ({ meta: [{ title: "Sales Targets & Commission - Ayawin Stock Solution" }] }),
});
