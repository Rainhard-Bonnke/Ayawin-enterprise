import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/features/settings/page";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "Settings - Ayawin Stock Solution" }] }),
});
