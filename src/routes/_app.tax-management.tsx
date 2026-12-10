import { createFileRoute } from "@tanstack/react-router";
import { TaxManagementPage } from "@/features/tax-management/page";

export const Route = createFileRoute("/_app/tax-management")({
  component: TaxManagementPage,
  head: () => ({ meta: [{ title: "Tax Management — Ayawin Stock Solution" }] }),
});
