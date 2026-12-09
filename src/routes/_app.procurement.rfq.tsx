import { createFileRoute } from "@tanstack/react-router";
import { PlannedModulePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/procurement/rfq")({
  component: () => <PlannedModulePage route="/procurement/rfq" description="Prepare and compare supplier quotations." parentRoute="/procurement" />,
});
