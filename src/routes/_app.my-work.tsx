import { createFileRoute } from "@tanstack/react-router";
import { MyWorkPage } from "@/features/my-work/page";

export const Route = createFileRoute("/_app/my-work")({
  component: MyWorkPage,
  head: () => ({ meta: [{ title: "My Work - Ayawin ERP" }] }),
});
