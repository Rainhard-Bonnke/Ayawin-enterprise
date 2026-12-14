import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/hr/recruitment")({
  component: RecruitmentRoute,
});

function RecruitmentRoute() {
  return <Navigate to="/hr" search={{ tab: "recruitment" }} replace />;
}
