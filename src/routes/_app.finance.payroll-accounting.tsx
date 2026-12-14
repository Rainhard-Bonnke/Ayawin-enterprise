import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useAction, useList } from "@/lib/queryHooks";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/finance/payroll-accounting")({
  component: PayrollAccountingPage,
  head: () => ({ meta: [{ title: "Payroll Accounting - Ayawin Stock Solution" }] }),
});

function PayrollAccountingPage() {
  const { token } = useAuth();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const runs = useList(
    ["payroll-accounting", "runs"],
    ({ signal }) => v1Api.hr.payrollRuns(token!, signal),
    { enabled: Boolean(token) },
  );
  const createRun = useAction({
    mutationFn: () => v1Api.hr.createPayrollRun(token!, month),
  });
  const postRun = useAction({
    mutationFn: (runId: string) => v1Api.hr.postPayrollRun(token!, runId),
  });

  const create = async () => {
    try {
      await createRun.mutateAsync();
      await runs.refetch();
      toast.success("Payroll accounting run created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create payroll run");
    }
  };

  const post = async (runId: string) => {
    try {
      await postRun.mutateAsync(runId);
      await runs.refetch();
      toast.success("Payroll journal posted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to post payroll journal");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Payroll Accounting" description="Create payroll runs and post payroll journals." />
      <Card>
        <CardContent className="flex items-end gap-3 pt-4">
          <div>
            <label htmlFor="payroll-month" className="mb-2 block text-sm font-medium">Payroll month</label>
            <Input id="payroll-month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </div>
          <Button type="button" onClick={() => void create()} disabled={!token || createRun.isPending}>Create run</Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="pt-4">
          {runs.isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading payroll runs...</div>
          ) : runs.error ? (
            <div className="py-8 text-center text-sm text-destructive">Unable to load payroll runs.</div>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Month</TableHead><TableHead>Status</TableHead><TableHead>Journal</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
              <TableBody>
                {(runs.data ?? []).map((run) => (
                  <TableRow key={String(run.id)}>
                    <TableCell>{String(run.payroll_month || "-")}</TableCell>
                    <TableCell>{String(run.status || "draft")}</TableCell>
                    <TableCell>{run.journal_id ? String(run.journal_id) : "-"}</TableCell>
                    <TableCell>
                      <Button type="button" size="sm" variant="outline" disabled={String(run.status) === "posted" || postRun.isPending} onClick={() => void post(String(run.id))}>
                        Post journal
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {(runs.data ?? []).length === 0 && (
                  <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No payroll runs found.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
