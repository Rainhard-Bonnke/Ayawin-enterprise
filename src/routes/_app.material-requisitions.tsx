import { createFileRoute } from "@tanstack/react-router";
import { MaterialRequisitionsPage } from "@/features/material-requisitions/page";

export const Route = createFileRoute("/_app/material-requisitions")({
  component: MaterialRequisitionsPage,
  head: () => ({ meta: [{ title: "Material Requisitions - Ayawin Stock Solution" }] }),
});
