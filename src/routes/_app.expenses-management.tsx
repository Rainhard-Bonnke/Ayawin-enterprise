import { createFileRoute } from "@tanstack/react-router";
import { ExpensesManagementPage } from "@/features/expenses-management/page";

export const Route = createFileRoute("/_app/expenses-management")({
  component: ExpensesManagementPage,
  head: () => ({ meta: [{ title: "Expenses Management — Ayawin Stock Solution" }] }),
});
