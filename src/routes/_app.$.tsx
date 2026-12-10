import { createFileRoute } from "@tanstack/react-router";
import { RegistryWorkspacePage } from "@/components/PlannedModulePage";

export const Route = createFileRoute("/_app/$")({
  component: RegistryWorkspacePage,
});
