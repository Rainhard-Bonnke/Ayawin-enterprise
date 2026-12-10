import { createFileRoute } from "@tanstack/react-router";
import { InventoryPage } from "@/features/inventory/page";

export const Route = createFileRoute("/_app/inventory")({
  component: InventoryPage,
  head: () => ({ meta: [{ title: "Inventory - Ayawin Stock Solution" }] }),
});
