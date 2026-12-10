import { createFileRoute } from "@tanstack/react-router";
import { useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { DeliveryPage } from "@/features/delivery/page";
import { DriverStockPage } from "@/features/driver-stock/page";
import { RouteClosuresPage } from "@/features/route-closures/page";

export const Route = createFileRoute("/_app/delivery")({
  component: DeliveryManagementPage,
  head: () => ({ meta: [{ title: "Delivery & Logistics - Ayawin Stock Solution" }] }),
});

function DeliveryManagementPage() {
  const [tab] = useValidatedUrlSearchParam(
    "tab",
    ["dispatch", "driver-stock", "route-closures"],
    "dispatch",
  );
  if (tab === "driver-stock") return <DriverStockPage />;
  if (tab === "route-closures") return <RouteClosuresPage />;
  return <DeliveryPage />;
}
