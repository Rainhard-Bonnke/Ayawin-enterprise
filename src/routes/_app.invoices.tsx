import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/features/invoices/page";

export const Route = createFileRoute("/_app/invoices")({
  component: InvoicesPage,
  head: () => ({ meta: [{ title: "Invoicing — Ayawin Stock Solution" }] }),
});
