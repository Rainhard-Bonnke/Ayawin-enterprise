import { createFileRoute } from "@tanstack/react-router";
import { SupplierCreditNotesPage } from "@/features/supplier-credit-notes/page";

export const Route = createFileRoute("/_app/supplier-credit-notes")({
  component: SupplierCreditNotesPage,
  head: () => ({ meta: [{ title: "Supplier Credit Notes - Ayawin Stock Solution" }] }),
});
