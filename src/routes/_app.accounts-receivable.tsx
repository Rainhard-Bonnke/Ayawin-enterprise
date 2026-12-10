import { createFileRoute } from "@tanstack/react-router";
import { AccountsReceivablePage } from "@/features/accounts-receivable/page";

export const Route = createFileRoute("/_app/accounts-receivable")({
  component: AccountsReceivablePage,
  head: () => ({ meta: [{ title: "Accounts Receivable - Ayawin Stock Solution" }] }),
});
