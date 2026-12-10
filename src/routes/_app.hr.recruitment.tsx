import { createFileRoute } from "@tanstack/react-router";
import { PlannedModulePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/hr/recruitment")({
  component: () => <PlannedModulePage route="/hr/recruitment" description="Track requisitions, candidates, and hiring decisions." parentRoute="/hr" />,
});
