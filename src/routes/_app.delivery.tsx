import { createFileRoute } from "@tanstack/react-router";
import { DeliveryPage } from "@/features/delivery/page";

export const Route = createFileRoute("/_app/delivery")({
  component: DeliveryPage,
  head: () => ({ meta: [{ title: "Delivery & Logistics - Ayawin Stock Solution" }] }),
});
