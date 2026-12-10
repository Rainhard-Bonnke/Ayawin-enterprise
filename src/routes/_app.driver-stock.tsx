import { createFileRoute } from "@tanstack/react-router";
import { DriverStockPage } from "@/features/driver-stock/page";

export const Route = createFileRoute("/_app/driver-stock")({
  component: DriverStockPage,
  head: () => ({ meta: [{ title: "Driver Stock & Counts - Ayawin Stock Solution" }] }),
});
