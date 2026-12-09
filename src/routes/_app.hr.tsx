import { createFileRoute } from "@tanstack/react-router";
import { HRPage } from "@/features/hr/page";

export const Route = createFileRoute("/_app/hr")({
  component: HRPage,
  head: () => ({ meta: [{ title: "HR & Payroll - Ayawin Stock Solution" }] }),
});
