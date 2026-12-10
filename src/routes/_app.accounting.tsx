import { createFileRoute } from "@tanstack/react-router";
import { Accounting } from "@/features/accounting/page";

export const Route = createFileRoute("/_app/accounting")({
  component: Accounting,
  head: () => ({ meta: [{ title: "Accounting & Finance — Ayawin Stock Solution" }] }),
});
