import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useAction, useList } from "@/lib/queryHooks";
import { toast } from "sonner";

export function P6HrCompletionTabs({ tab }: { tab: "performance" | "training" | "discipline" | "benefits" | "reports" }) {
  const { token } = useAuth();
  const [name, setName] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");

  const cycles = useList(["hr","performance-cycles"], ({ signal }) => v1Api.hr.appraisalCycles(token!, signal), { enabled: Boolean(token) && tab === "performance" });
  const training = useList(["hr","training-sessions"], ({ signal }) => v1Api.hr.trainingSessions(token!, signal), { enabled: Boolean(token) && tab === "training" });
  const discipline = useList(["hr","discipline-cases"], ({ signal }) => v1Api.hr.disciplineCases(token!, signal), { enabled: Boolean(token) && tab === "discipline" });
  const benefits = useList(["hr","benefit-plans"], ({ signal }) => v1Api.hr.benefitPlans(token!, signal), { enabled: Boolean(token) && tab === "benefits" });
  const grievances = useList(["hr","grievances"], ({signal}) => v1Api.hr.hrGrievances(token!, signal), {enabled:Boolean(token) && tab==="discipline"});
  const reports = useList(["hr","reports-summary"], ({ signal }) => v1Api.hr.hrReportsSummary(token!, signal), { enabled: Boolean(token) && tab === "reports" });

  const createCycle = useAction({
    mutationFn: () => v1Api.hr.createAppraisalCycle(token!, { name, period_start: periodStart, period_end: periodEnd }),
  });
  const createTraining = useAction({
    mutationFn: () => v1Api.hr.createTrainingSession(token!, { title: name, session_start: periodStart || null, session_end: periodEnd || null }),
  });
  const createDiscipline = useAction({
    mutationFn: () => v1Api.hr.createDisciplineCase(token!, { employee_id: name, incident_type: periodStart }),
  });
  const createBenefit = useAction({
    mutationFn: () => v1Api.hr.createBenefitPlan(token!, { plan_code: name, name: periodStart, plan_type: "other" }),
  });
  const createGrievance = useAction({
    mutationFn: () => v1Api.hr.createHrGrievance(token!, {employee_id:name, subject:periodStart, description:periodEnd}),
  });

  const create = async () => {
    try {
      if (tab === "performance") await createCycle.mutateAsync();
      if (tab === "training") await createTraining.mutateAsync();
      if (tab === "discipline") await createDiscipline.mutateAsync();
      if (tab === "benefits") await createBenefit.mutateAsync();
      if (tab === "discipline") await createGrievance.mutateAsync();
      toast.success("P6 record created");
      setName("");
      setPeriodStart("");
      setPeriodEnd("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save P6 record");
    }
  };

  const titles: Record<typeof tab, string> = {
    performance: "Performance management",
    training: "Training and development",
    discipline: "Discipline and compliance",
    benefits: "Benefits and claims",
    reports: "HR reports",
  };
  const rows = tab === "performance" ? cycles.data ?? [] :
    tab === "training" ? training.data ?? [] :
      tab === "discipline" ? [...(discipline.data ?? []), ...(grievances.data ?? [])] :
        tab === "benefits" ? benefits.data ?? [] : [];

  return (
    <div className="space-y-4">
      <PageHeader title={titles[tab]} description="P6 HR records and review workflow." />
      {tab !== "reports" && (
        <Card>
          <CardHeader><CardTitle>Create record</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <div><Label htmlFor="p6-name">Name / Employee ID</Label><Input id="p6-name" value={name} onChange={(event) => setName(event.target.value)} /></div>
            {tab !== "discipline" && <div><Label htmlFor="p6-start">Start / Plan code</Label><Input id="p6-start" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></div>}
            {tab === "performance" || tab === "training" ? <div><Label htmlFor="p6-end">End / session end</Label><Input id="p6-end" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></div> : null}
            {tab === "discipline" && <div><Label htmlFor="p6-incident">Incident type</Label><Input id="p6-incident" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></div>}
            <Button type="button" onClick={() => void create()}>Create</Button>
          </CardContent>
        </Card>
      )}
      {tab === "reports" ? (
        <Card><CardHeader><CardTitle>HR summary</CardTitle></CardHeader><CardContent>
          <pre className="text-sm">{JSON.stringify(reports.data ?? {}, null, 2)}</pre>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="pt-4">
          <Table>
            <TableHeader><TableRow><TableHead>Name / identifier</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={String(row.id)}>
                  <TableCell>{String(row.name || row.title || row.case_no || row.plan_code || row.id)}</TableCell>
                  <TableCell>{String(row.status || "active")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}
    </div>
  );
}
