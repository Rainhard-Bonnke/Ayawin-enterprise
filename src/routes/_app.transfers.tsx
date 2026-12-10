import { createFileRoute } from "@tanstack/react-router";
import { WarehouseTransfersPage } from "@/features/transfers/page";

export const Route = createFileRoute("/_app/transfers")({
  component: WarehouseTransfersPage,
  head: () => ({ meta: [{ title: "Warehouse Transfers - Ayawin Stock Solution" }] }),
});
