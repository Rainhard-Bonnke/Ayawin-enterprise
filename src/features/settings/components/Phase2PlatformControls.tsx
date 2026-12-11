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
import { importRows } from "@/lib/api-v1";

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
  const [importType, setImportType] = useState<"customers" | "items" | "attendance">("customers");
  const [importDryRun, setImportDryRun] = useState(true);
  const [importReport, setImportReport] = useState<Record<string, unknown> | null>(null);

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
                <div className="space-y-1">
                  <Label htmlFor="import-wizard-type">Template</Label>
                  <select id="import-wizard-type" className="h-10 w-full rounded-md border px-3 text-sm"
                    value={importType} onChange={(event) => setImportType(event.target.value as "customers" | "items" | "attendance")}>
                    <option value="customers">Customers</option>
                    <option value="items">Items and prices</option>
                    <option value="attendance">Attendance</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm sm:pt-6">
                  <input type="checkbox" checked={importDryRun} onChange={(event) => setImportDryRun(event.target.checked)} />
                  Dry run (validate only)
                </label>
                <div className="space-y-1">
                  <Label htmlFor="import-wizard-file">CSV file</Label>
                  <Input id="import-wizard-file" type="file" accept=".csv,text/csv"
                    onChange={async (event) => {
                      if (!token) return;
                      const file = event.target.files?.[0];
                      if (!file) return;
                      try {
                        const text = await file.text();
                        const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean);
                        const headers = headerLine.split(",").map((value) => value.trim());
                        const rows = lines.map((line) => {
                          const values = line.split(",").map((value) => value.trim());
                          return Object.fromEntries(headers.map((header, index) => [header, values[index] || ""]));
                        });
                        const result = await importRows(token, importType, rows, file.name, importDryRun);
                        setImportReport({ ...result, dry_run: importDryRun });
                        await reload();
                        toast.success(importDryRun ? "Import dry run completed" : "Import applied");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Import failed");
                      }
                    }} />
                </div>
              </div>
              {importReport && (
                <div className="rounded-md border p-3 text-sm">
                  <p className="font-medium">Validation report</p>
                  <p>Total: {String(importReport.total)} · Success: {String(importReport.success)} · Errors: {Array.isArray(importReport.errors) ? importReport.errors.length : 0}</p>
                  {Array.isArray(importReport.errors) && importReport.errors.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                      {importReport.errors.slice(0, 20).map((error, index) => (
                        <li key={index}>{String(error.row)} · {String(error.error)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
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
                  <div key={String(row.id)} className="flex items-center justify-between rounded border p-2 text-sm">
                    <span>
                      {String(row.import_type || row.entity_type)} · <StatusBadge status={String(row.status)} /> · Rows{" "}
                      {String(row.row_count ?? row.total_rows)}
                    </span>
                    {String(row.status) !== "rolled_back" && (
                      <Button size="sm" variant="outline" onClick={async () => {
                        if (!token) return;
                        try {
                          await v1Api.platform.rollbackImportJob(token, String(row.id));
                          await reload();
                          toast.success("Import rolled back");
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : "Unable to roll back import");
                        }
                      }}>Rollback</Button>
                    )}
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
