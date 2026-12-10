import { createFileRoute } from "@tanstack/react-router";
import { AccountsPayablePage } from "@/features/accounts-payable/page";

export const Route = createFileRoute("/_app/accounts-payable")({
  component: AccountsPayablePage,
  head: () => ({ meta: [{ title: "Accounts Payable - Ayawin Stock Solution" }] }),
});
