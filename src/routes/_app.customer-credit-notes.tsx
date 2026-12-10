import { createFileRoute } from "@tanstack/react-router";
import { CustomerCreditNotesPage } from "@/features/customer-credit-notes/page";

export const Route = createFileRoute("/_app/customer-credit-notes")({
  component: CustomerCreditNotesPage,
  head: () => ({ meta: [{ title: "Customer Credit Notes - Ayawin Stock Solution" }] }),
});
