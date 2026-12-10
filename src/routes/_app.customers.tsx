import { createFileRoute } from "@tanstack/react-router";
import { CustomersPage } from "@/features/customers/page";

export const Route = createFileRoute("/_app/customers")({
  component: CustomersPage,
  head: () => ({ meta: [{ title: "Customers (CRM) - Ayawin Stock Solution" }] }),
});
