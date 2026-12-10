import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { SalesPage } from "@/features/sales/page";

function SalesRouteContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname === "/sales" ? <SalesPage /> : <Outlet />;
}

export const Route = createFileRoute("/_app/sales")({
  component: SalesRouteContent,
  head: () => ({ meta: [{ title: "Sales & Orders - Ayawin Stock Solution" }] }),
});
