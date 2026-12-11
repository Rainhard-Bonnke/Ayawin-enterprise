import { useEffect, useState } from "react";
import { toast } from "sonner";
import { TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";

export function OrganisationStructureTab() {
  const { token } = useAuth();
  const [departments, setDepartments] = useState<Record<string, unknown>[]>([]);
  const [positions, setPositions] = useState<Record<string, unknown>[]>([]);
  const [chart, setChart] = useState<Record<string, unknown>[]>([]);
  const [grades, setGrades] = useState<Record<string, unknown>[]>([]);
  const [costCentres, setCostCentres] = useState<Record<string, unknown>[]>([]);
  const [department, setDepartment] = useState({ code: "", name: "" });
  const [position, setPosition] = useState({ code: "", title: "", department_id: "", headcount_budget: "1" });

  const reload = async () => {
    if (!token) return;
    const [departmentRows, positionRows, chartRows, gradeRows, costRows] = await Promise.all([
      v1Api.hr.orgDepartments(token),
      v1Api.hr.orgPositions(token),
      v1Api.hr.orgChart(token),
      v1Api.platform.orgGrades(token),
      v1Api.platform.orgCostCentres(token),
    ]);
    setDepartments(Array.isArray(departmentRows) ? departmentRows : []);
    setPositions(Array.isArray(positionRows) ? positionRows : []);
    setChart(Array.isArray(chartRows) ? chartRows : []);
    setGrades(Array.isArray(gradeRows) ? gradeRows : []);
    setCostCentres(Array.isArray(costRows) ? costRows : []);
  };

  useEffect(() => {
    void reload().catch((error) => toast.error(error instanceof Error ? error.message : "Unable to load organisation"));
  }, [token]);

  const saveDepartment = async () => {
    if (!token || !department.code.trim() || !department.name.trim()) return;
    try {
      await v1Api.hr.createOrgDepartment(token, department);
      setDepartment({ code: "", name: "" });
      await reload();
      toast.success("Department saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save department");
    }
  };

  const savePosition = async () => {
    if (!token || !position.code.trim() || !position.title.trim()) return;
    try {
      await v1Api.hr.createOrgPosition(token, {
        ...position,
        department_id: position.department_id || null,
        headcount_budget: Number(position.headcount_budget),
      });
      setPosition({ code: "", title: "", department_id: "", headcount_budget: "1" });
      await reload();
      toast.success("Position saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save position");
    }
  };

  return (
    <TabsContent value="organisation" className="mt-4 grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Departments</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="org-department-code">Code</Label>
              <Input id="org-department-code" value={department.code} onChange={(event) => setDepartment({ ...department, code: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="org-department-name">Name</Label>
              <Input id="org-department-name" value={department.name} onChange={(event) => setDepartment({ ...department, name: event.target.value })} />
            </div>
          </div>
          <Button type="button" onClick={() => void saveDepartment()} disabled={!department.code || !department.name}>Save department</Button>
          <ul className="space-y-1">{departments.map((row) => (
            <li key={String(row.id)} className="rounded border p-2 text-sm">{String(row.code)} · {String(row.name)}</li>
          ))}</ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Positions and reporting line</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="org-position-code">Code</Label>
              <Input id="org-position-code" value={position.code} onChange={(event) => setPosition({ ...position, code: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="org-position-title">Title</Label>
              <Input id="org-position-title" value={position.title} onChange={(event) => setPosition({ ...position, title: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="org-position-department">Department</Label>
              <select id="org-position-department" className="h-10 w-full rounded-md border px-3 text-sm"
                value={position.department_id} onChange={(event) => setPosition({ ...position, department_id: event.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((row) => <option key={String(row.id)} value={String(row.id)}>{String(row.name)}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="org-headcount">Headcount budget</Label>
              <Input id="org-headcount" type="number" min="0" value={position.headcount_budget}
                onChange={(event) => setPosition({ ...position, headcount_budget: event.target.value })} />
            </div>
          </div>
          <Button type="button" onClick={() => void savePosition()} disabled={!position.code || !position.title}>Save position</Button>
          <ul className="space-y-1">{positions.map((row) => (
            <li key={String(row.id)} className="rounded border p-2 text-sm">{String(row.code)} · {String(row.title)} · {String(row.department_name || "Unassigned")}</li>
          ))}</ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Org chart</CardTitle></CardHeader>
        <CardContent>
          {chart.length ? (
            <ul className="space-y-2">{chart.map((row) => (
              <li key={String(row.id)} className="rounded border p-2 text-sm">
                {String(row.title)} · {String(row.department_name || "Unassigned")} · {String(row.filled_count || 0)}/{String(row.headcount_budget || 0)}
              </li>
            ))}</ul>
          ) : <p className="text-sm text-muted-foreground">No positions yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Grades and cost centres</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div><h3 className="mb-2 text-sm font-medium">Grades</h3><ul className="space-y-1">{grades.map((row) => (
            <li key={String(row.id)} className="rounded border p-2 text-xs">{String(row.code)} · {String(row.name)}</li>
          ))}</ul></div>
          <div><h3 className="mb-2 text-sm font-medium">Cost centres</h3><ul className="space-y-1">{costCentres.map((row) => (
            <li key={String(row.id)} className="rounded border p-2 text-xs">{String(row.code)} · {String(row.name)}</li>
          ))}</ul></div>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
