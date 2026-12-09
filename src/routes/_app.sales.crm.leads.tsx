import { createFileRoute } from "@tanstack/react-router";
import { PlannedModulePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/sales/crm/leads")({
  component: () => (
    <PlannedModulePage
      route="/sales/crm/leads"
      description="Capture leads, qualify opportunities, and manage customer follow-up."
      parentRoute="/sales/crm"
    />
  ),
  head: () => ({ meta: [{ title: "CRM & Quotations - Ayawin Stock Solution" }] }),
});
