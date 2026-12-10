import { createFileRoute } from "@tanstack/react-router";
import { Procurement } from "@/features/procurement/page";

export const Route = createFileRoute("/_app/procurement")({
  component: Procurement,
  head: () => ({ meta: [{ title: "Procurement - Ayawin Stock Solution" }] }),
});
