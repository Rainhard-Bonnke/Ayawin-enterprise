import { createFileRoute } from "@tanstack/react-router";
import { CrmPage } from "@/features/crm/page";

export const Route = createFileRoute("/_app/sales/crm/leads")({
  component: CrmPage,
  head: () => ({ meta: [{ title: "CRM & Quotations - Ayawin Stock Solution" }] }),
});
