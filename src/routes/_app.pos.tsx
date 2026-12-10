import { createFileRoute } from "@tanstack/react-router";
import { PosPage } from "@/features/pos/page";

export const Route = createFileRoute("/_app/pos")({
  component: PosPage,
  head: () => ({ meta: [{ title: "Point of Sale - Ayawin Stock Solution" }] }),
});
