import { createFileRoute } from "@tanstack/react-router";
import { UsersPage } from "@/features/users/page";

export const Route = createFileRoute("/_app/users")({
  component: UsersPage,
  head: () => ({ meta: [{ title: "Users & Roles - Ayawin Stock Solution" }] }),
});
