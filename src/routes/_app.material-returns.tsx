import { createFileRoute } from "@tanstack/react-router";
import { MaterialReturnsPage } from "@/features/material-returns/page";

export const Route = createFileRoute("/_app/material-returns")({
  component: MaterialReturnsPage,
  head: () => ({ meta: [{ title: "Material Returns - Ayawin Stock Solution" }] }),
});
