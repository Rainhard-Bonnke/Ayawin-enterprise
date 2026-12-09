import { createFileRoute } from "@tanstack/react-router";
import { PlannedModulePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/sales-targets")({
  component: () => (
    <PlannedModulePage
      route="/sales-targets"
      description="Create targets, track achievement, and manage commission plans."
    />
  ),
  head: () => ({ meta: [{ title: "Sales Targets & Commission - Ayawin Stock Solution" }] }),
});
