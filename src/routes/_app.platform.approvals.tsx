import { createFileRoute } from "@tanstack/react-router";
import { ApprovalsPage } from "@/features/approvals/page";

export const Route = createFileRoute("/_app/platform/approvals")({
  component: ApprovalsPage,
  head: () => ({ meta: [{ title: "Approvals Inbox - Ayawin ERP" }] }),
});
