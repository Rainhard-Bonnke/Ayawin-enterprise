import { createFileRoute } from "@tanstack/react-router";
import { MasterDataPage } from "@/features/master-data/page";

export const Route = createFileRoute("/_app/master-data")({
  component: MasterDataPage,
  head: () => ({ meta: [{ title: "Master Data - Ayawin Stock Solution" }] }),
});
