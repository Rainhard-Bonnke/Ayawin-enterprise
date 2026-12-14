import { createFileRoute } from "@tanstack/react-router";
import { SalesPricingPage } from "@/features/sales/pricing/SalesPricingPage";

export const Route = createFileRoute("/_app/sales/pricing")({
  component: SalesPricingPage,
  head: () => ({ meta: [{ title: "Pricing & Discounts - Ayawin Stock Solution" }] }),
});
