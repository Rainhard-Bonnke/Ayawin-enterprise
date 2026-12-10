import { createFileRoute } from "@tanstack/react-router";
import { ModuleLandingPage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/sales/pricing")({
  component: () => <ModuleLandingPage route="/sales/pricing" />,
  head: () => ({ meta: [{ title: "Pricing & Discounts - Ayawin Stock Solution" }] }),
});
