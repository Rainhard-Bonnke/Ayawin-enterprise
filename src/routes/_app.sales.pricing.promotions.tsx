import { createFileRoute } from "@tanstack/react-router";
import { PlannedModulePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/sales/pricing/promotions")({
  component: () => (
    <PlannedModulePage
      route="/sales/pricing/promotions"
      description="Create approved promotions with effective dates and usage limits."
      parentRoute="/sales/pricing"
    />
  ),
  head: () => ({ meta: [{ title: "Promotions - Ayawin Stock Solution" }] }),
});
