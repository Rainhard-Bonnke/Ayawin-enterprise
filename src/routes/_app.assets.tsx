import { createFileRoute } from "@tanstack/react-router";
import { FixedAssetsPage } from "@/features/assets/page";

export const Route = createFileRoute("/_app/assets")({
  component: FixedAssetsPage,
  head: () => ({ meta: [{ title: "Assets - Ayawin Stock Solution" }] }),
});
