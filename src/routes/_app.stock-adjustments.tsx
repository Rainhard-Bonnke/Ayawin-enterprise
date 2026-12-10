import { createFileRoute } from "@tanstack/react-router";
import { StockAdjustmentsPage } from "@/features/stock-adjustments/page";

export const Route = createFileRoute("/_app/stock-adjustments")({
  component: StockAdjustmentsPage,
  head: () => ({ meta: [{ title: "Stock Adjustments - Ayawin Stock Solution" }] }),
});
