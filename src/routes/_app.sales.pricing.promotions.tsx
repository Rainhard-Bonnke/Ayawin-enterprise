import { createFileRoute } from "@tanstack/react-router";
import { SalesPricingPage } from "@/features/sales/pricing/SalesPricingPage";

export const Route = createFileRoute("/_app/sales/pricing/promotions")({
  component: SalesPricingPage,
  head: () => ({ meta: [{ title: "Promotions - Ayawin Stock Solution" }] }),
});
