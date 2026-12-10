import { createFileRoute } from "@tanstack/react-router";
import { BankReconciliationPage } from "@/features/bank-reconciliation/page";

export const Route = createFileRoute("/_app/bank-reconciliation")({
  component: BankReconciliationPage,
  head: () => ({ meta: [{ title: "Bank reconciliation - Ayawin Stock Solution" }] }),
});
