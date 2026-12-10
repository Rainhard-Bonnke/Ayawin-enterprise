import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { toast } from "sonner";

export function Phase2PlatformControls() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [grades, setGrades] = useState<Record<string, unknown>[]>([]);
  const [costCentres, setCostCentres] = useState<Record<string, unknown>[]>([]);
  const [imports, setImports] = useState<Record<string, unknown>[]>([]);
  const [reminders, setReminders] = useState<Record<string, unknown>[]>([]);
  const [documents, setDocuments] = useState<Record<string, unknown>[]>([]);
  const [grade, setGrade] = useState({
    code: "",
    name: "",
    minimum_salary: "",
    maximum_salary: "",
  });
  const [costCentre, setCostCentre] = useState({ code: "", name: "", department_id: "" });
  const [importJob, setImportJob] = useState({
    import_type: "",
    status: "dry_run",
    row_count: "0",
  });

  const reload = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [gradeRows, costRows, importRows, reminderRows, documentRows] = await Promise.all([
        v1Api.platform.orgGrades(token),
        v1Api.platform.orgCostCentres(token),
        v1Api.platform.importJobs(token),
        v1Api.platform.reminders(token),
        v1Api.platform.documentRecords(token),
      ]);
      setGrades(gradeRows);
      setCostCentres(costRows);
      setImports(importRows);
      setReminders(reminderRows);
      setDocuments(documentRows);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load Phase 2 controls");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>
          Refresh
        </Button>
      </div>
      <Tabs defaultValue="organization">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="organization">Organisation</TabsTrigger>
          <TabsTrigger value="imports">Imports</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>

        <TabsContent value="organization" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Salary grades</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="grade-code">Code</Label>
                  <Input
                    id="grade-code"
                    value={grade.code}
                    onChange={(e) => setGrade({ ...grade, code: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="grade-name">Name</Label>
                  <Input
                    id="grade-name"
                    value={grade.name}
                    onChange={(e) => setGrade({ ...grade, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="grade-minimum-salary">Minimum salary</Label>
                  <Input
                    id="grade-minimum-salary"
                    type="number"
                    value={grade.minimum_salary}
                    onChange={(e) => setGrade({ ...grade, minimum_salary: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="grade-maximum-salary">Maximum salary</Label>
                  <Input
                    id="grade-maximum-salary"
                    type="number"
                    value={grade.maximum_salary}
                    onChange={(e) => setGrade({ ...grade, maximum_salary: e.target.value })}
                  />
                </div>
              </div>
              <Button
                disabled={!token || !grade.code || !grade.name}
                onClick={async () => {
                  if (!token) return;
                  await v1Api.platform.saveOrgGrade(token, {
                    code: grade.code,
                    name: grade.name,
                    minimum_salary: Number(grade.minimum_salary),
                    maximum_salary: Number(grade.maximum_salary),
                  });
                  setGrade({ code: "", name: "", minimum_salary: "", maximum_salary: "" });
                  await reload();
                  toast.success("Grade saved");
                }}
              >
                Save grade
              </Button>
              <div className="space-y-1">
                {grades.map((row) => (
                  <div key={String(row.id)} className="rounded border p-2 text-sm">
                    {String(row.code)} · {String(row.name)}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Cost centres</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label htmlFor="cost-centre-code">Code</Label>
                  <Input
                    id="cost-centre-code"
                    value={costCentre.code}
                    onChange={(e) => setCostCentre({ ...costCentre, code: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="cost-centre-name">Name</Label>
                  <Input
                    id="cost-centre-name"
                    value={costCentre.name}
                    onChange={(e) => setCostCentre({ ...costCentre, name: e.target.value })}
                  />
                </div>
              </div>
              <Button
                disabled={!token || !costCentre.code || !costCentre.name}
                onClick={async () => {
                  if (!token) return;
                  await v1Api.platform.saveOrgCostCentre(token, {
                    code: costCentre.code,
                    name: costCentre.name,
                    department_id: costCentre.department_id || null,
                  });
                  setCostCentre({ code: "", name: "", department_id: "" });
                  await reload();
                  toast.success("Cost centre saved");
                }}
              >
                Save cost centre
              </Button>
              <div className="space-y-1">
                {costCentres.map((row) => (
                  <div key={String(row.id)} className="rounded border p-2 text-sm">
                    {String(row.code)} · {String(row.name)}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="imports" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Import jobs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div>
                  <Label htmlFor="import-type">Import type</Label>
                  <Input
                    id="import-type"
                    value={importJob.import_type}
                    onChange={(e) => setImportJob({ ...importJob, import_type: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="import-status">Status</Label>
                  <Input
                    id="import-status"
                    value={importJob.status}
                    onChange={(e) => setImportJob({ ...importJob, status: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="import-row-count">Row count</Label>
                  <Input
                    id="import-row-count"
                    type="number"
                    value={importJob.row_count}
                    onChange={(e) => setImportJob({ ...importJob, row_count: e.target.value })}
                  />
                </div>
              </div>
              <Button
                disabled={!token || !importJob.import_type}
                onClick={async () => {
                  if (!token) return;
                  await v1Api.platform.createImportJob(token, {
                    import_type: importJob.import_type,
                    status: importJob.status,
                    row_count: Number(importJob.row_count),
                  });
                  setImportJob({ import_type: "", status: "dry_run", row_count: "0" });
                  await reload();
                  toast.success("Import job recorded");
                }}
              >
                Create import job
              </Button>
              <div className="space-y-1">
                {imports.map((row) => (
                  <div key={String(row.id)} className="rounded border p-2 text-sm">
                    {String(row.import_type)} · <StatusBadge status={String(row.status)} /> · Rows{" "}
                    {String(row.row_count)}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Final documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {documents.length ? (
                documents.map((row) => (
                  <div
                    key={String(row.id)}
                    className="flex items-center justify-between rounded border p-3"
                  >
                    <div>
                      <div className="font-medium">
                        {String(row.document_number)} · {String(row.document_type)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        SHA256: {String(row.sha256).slice(0, 16)}…
                      </div>
                    </div>
                    <a
                      className="text-sm underline"
                      href={v1Api.platform.documentPdfUrl(
                        String(row.document_type),
                        String(row.document_id),
                      )}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open PDF
                    </a>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No final documents.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
