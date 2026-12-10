import { createFileRoute } from "@tanstack/react-router";
import { QuarantineDispositionPage } from "@/features/quarantine/page";

export const Route = createFileRoute("/_app/quarantine")({
  component: QuarantineDispositionPage,
  head: () => ({ meta: [{ title: "Quarantine Disposition - Ayawin Stock Solution" }] }),
});
