import { createFileRoute } from "@tanstack/react-router";
import { CashBankPage } from "@/features/cash-bank/page";

export const Route = createFileRoute("/_app/cash-bank")({
  component: CashBankPage,
  head: () => ({ meta: [{ title: "Cash & Bank — Ayawin Stock Solution" }] }),
});
