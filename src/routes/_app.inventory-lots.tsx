import { createFileRoute } from "@tanstack/react-router";
import { InventoryLotsPage } from "@/features/inventory-lots/page";

export const Route = createFileRoute("/_app/inventory-lots")({
  component: InventoryLotsPage,
  head: () => ({ meta: [{ title: "Inventory lots - Ayawin Stock Solution" }] }),
});
