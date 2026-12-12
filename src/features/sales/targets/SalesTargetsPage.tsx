import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useList } from "@/lib/queryHooks";
import { hasPermission } from "@/lib/rbac";
import {
  commissionPlanSchema,
  salesTargetSchema,
  type CommissionPlanFormValues,
  type SalesTargetFormValues,
} from "@/lib/schemas/reports";

function currentPeriod() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return {
    period_start: `${year}-${month}-01`,
    period_end: `${year}-${month}-${day}`,
  };
}

function validDate(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

const targetDefaults: SalesTargetFormValues = {
  sales_rep_id: "",
  period_start: "",
  period_end: "",
  target_amount: "",
};

const commissionDefaults: CommissionPlanFormValues = {
  code: "",
  name: "",
  rate_percent: "",
  effective_from: "",
  effective_to: "",
};

export function SalesTargetsPage() {
  const { token, user } = useAuth();
  const [statementPeriodStart, setStatementPeriodStart] = useState("");
  const [statementPeriodEnd, setStatementPeriodEnd] = useState("");
  const [importing, setImporting] = useState(false);
  const canManage = hasPermission(user, "sales.target.manage");
  const representativesQuery = useList(
    queryKeys.crm.salesRepresentatives(),
    ({ signal }) => v1Api.crm.salesRepresentatives(token!, signal),
    { enabled: Boolean(token) },
  );
  const targetForm = useForm<SalesTargetFormValues>({
    resolver: zodResolver(salesTargetSchema),
    defaultValues: targetDefaults,
  });
  const commissionForm = useForm<CommissionPlanFormValues>({
    resolver: zodResolver(commissionPlanSchema),
    defaultValues: commissionDefaults,
  });
  const periodStart = targetForm.watch("period_start");
  const periodEnd = targetForm.watch("period_end");
  const defaultRange = currentPeriod();
  const filters = {
    period_start: periodStart || defaultRange.period_start,
    period_end: periodEnd || defaultRange.period_end,
  };
  const performanceQuery = useList(
    queryKeys.salesReports.list({ report: "sales-performance", ...filters }),
    ({ signal }) => v1Api.reports.salesPerformance(token!, filters, signal),
    { enabled: Boolean(token) },
  );
  const saveTargetAction = useAction({
    mutationFn: (values: SalesTargetFormValues) =>
      v1Api.crm.saveSalesTarget(token!, {
        ...values,
        target_amount: Number(values.target_amount),
      }),
    invalidate: [queryKeys.salesReports.list()],
  });
  const savePlanAction = useAction({
    mutationFn: (values: CommissionPlanFormValues) =>
      v1Api.crm.createCommissionPlan(token!, {
        ...values,
        rate_percent: Number(values.rate_percent),
        effective_to: values.effective_to || undefined,
      }),
    invalidate: [queryKeys.salesReports.list()],
  });
  const createStatementAction = useAction({
    mutationFn: () =>
      v1Api.crm.createCommissionStatement(token!, {
        period_start: statementPeriodStart || defaultRange.period_start,
        period_end: statementPeriodEnd || defaultRange.period_end,
      }),
  });

  const importTargets = async (file: File) => {
    if (!token) return;
    setImporting(true);
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new Error("The workbook does not contain a worksheet");
      const headerRow = sheet.getRow(1);
      const headers = headerRow.values;
      if (!Array.isArray(headers)) throw new Error("The worksheet has no header row");
      let imported = 0;
      for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
        const row = sheet.getRow(rowNumber);
        const values = Object.fromEntries(
          headers.slice(1).map((header, index) => [String(header).trim(), row.getCell(index + 1).value]),
        );
        const salesRepId = String(values.sales_rep_id || "");
        const targetAmount = Number(values.target_amount);
        if (!salesRepId || !validDate(values.period_start) || !validDate(values.period_end)
          || !Number.isFinite(targetAmount)) continue;
        await v1Api.crm.saveSalesTarget(token, {
          sales_rep_id: salesRepId,
          period_start: String(values.period_start),
          period_end: String(values.period_end),
          target_amount: targetAmount,
        });
        imported += 1;
      }
      if (!imported) throw new Error("No valid target rows found");
      toast.success(`${imported} sales targets imported`);
      performanceQuery.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to import targets");
    } finally {
      setImporting(false);
    }
  };

  const saveTarget = targetForm.handleSubmit(async (values) => {
    try {
      await saveTargetAction.mutateAsync(values);
      toast.success("Sales target saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save target");
    }
  });
  const savePlan = commissionForm.handleSubmit(async (values) => {
    try {
      await savePlanAction.mutateAsync(values);
      commissionForm.reset(commissionDefaults);
      toast.success("Commission plan saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save commission plan");
    }
  });
  const performance = performanceQuery.data?.rows ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sales Targets and Commission"
        description="Set sales goals, manage commission plans, and review achievement."
      />
      {canManage && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Target assignment</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void saveTarget(event)}>
                <div>
                  <Label htmlFor="target-rep">Representative</Label>
                  <select
                    id="target-rep"
                    className="h-10 w-full rounded-md border px-3 text-sm"
                    {...targetForm.register("sales_rep_id")}
                  >
                    <option value="">Select representative</option>
                    {(representativesQuery.data ?? []).map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.full_name || row.username}
                      </option>
                    ))}
                  </select>
                  {targetForm.formState.errors.sales_rep_id && (
                    <p role="alert" className="text-sm text-destructive">
                      {targetForm.formState.errors.sales_rep_id.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="target-amount">Target amount (KES)</Label>
                  <Input
                    id="target-amount"
                    inputMode="decimal"
                    {...targetForm.register("target_amount")}
                  />
                  {targetForm.formState.errors.target_amount && (
                    <p role="alert" className="text-sm text-destructive">
                      {targetForm.formState.errors.target_amount.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="target-from">Period start</Label>
                  <Input id="target-from" type="date" {...targetForm.register("period_start")} />
                  {targetForm.formState.errors.period_start && (
                    <p role="alert" className="text-sm text-destructive">
                      {targetForm.formState.errors.period_start.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="target-to">Period end</Label>
                  <Input id="target-to" type="date" {...targetForm.register("period_end")} />
                  {targetForm.formState.errors.period_end && (
                    <p role="alert" className="text-sm text-destructive">
                      {targetForm.formState.errors.period_end.message}
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" disabled={!token || saveTargetAction.isPending}>
                    {saveTargetAction.isPending ? "Saving…" : "Save target"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Commission plan</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={(event) => void savePlan(event)}
              >
                <div>
                  <Label htmlFor="plan-code">Code</Label>
                  <Input id="plan-code" {...commissionForm.register("code")} />
                  {commissionForm.formState.errors.code && (
                    <p role="alert" className="text-sm text-destructive">
                      {commissionForm.formState.errors.code.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="plan-name">Name</Label>
                  <Input id="plan-name" {...commissionForm.register("name")} />
                  {commissionForm.formState.errors.name && (
                    <p role="alert" className="text-sm text-destructive">
                      {commissionForm.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="plan-rate">Rate %</Label>
                  <Input
                    id="plan-rate"
                    inputMode="decimal"
                    {...commissionForm.register("rate_percent")}
                  />
                  {commissionForm.formState.errors.rate_percent && (
                    <p role="alert" className="text-sm text-destructive">
                      {commissionForm.formState.errors.rate_percent.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="plan-from">Effective from</Label>
                  <Input
                    id="plan-from"
                    type="date"
                    {...commissionForm.register("effective_from")}
                  />
                  {commissionForm.formState.errors.effective_from && (
                    <p role="alert" className="text-sm text-destructive">
                      {commissionForm.formState.errors.effective_from.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="plan-to">Effective to</Label>
                  <Input
                    id="plan-to"
                    type="date"
                    {...commissionForm.register("effective_to")}
                  />
                  {commissionForm.formState.errors.effective_to && (
                    <p role="alert" className="text-sm text-destructive">
                      {commissionForm.formState.errors.effective_to.message}
                    </p>
                  )}
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={!token || savePlanAction.isPending}>
                    {savePlanAction.isPending ? "Saving…" : "Save plan"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Commission statements and target import</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="statement-from">Statement period start</Label>
              <Input
                id="statement-from"
                type="date"
                value={statementPeriodStart}
                onChange={(event) => setStatementPeriodStart(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="statement-to">Statement period end</Label>
              <Input
                id="statement-to"
                type="date"
                value={statementPeriodEnd}
                onChange={(event) => setStatementPeriodEnd(event.target.value)}
              />
            </div>
            <Button
              type="button"
              disabled={createStatementAction.isPending}
              onClick={async () => {
                try {
                  await createStatementAction.mutateAsync();
                  toast.success("Approved commission statement created");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Unable to create statement");
                }
              }}
            >
              {createStatementAction.isPending ? "Creating…" : "Create statement"}
            </Button>
            <div>
              <Label htmlFor="target-import">Excel target import</Label>
              <Input
                id="target-import"
                type="file"
                accept=".xlsx"
                disabled={importing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importTargets(file);
                  event.target.value = "";
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {representativesQuery.isError && (
        <p role="alert">Unable to load sales representatives. {representativesQuery.error.message}</p>
      )}
      {performanceQuery.isPending && <p role="status">Loading target performance…</p>}
      {performanceQuery.isError && (
        <p role="alert">Unable to load target performance. {performanceQuery.error.message}</p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Achievement</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Representative</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Achieved</TableHead>
                <TableHead>Achievement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {performance.map((row, index) => (
                <TableRow key={String(row.sales_rep_id || row.id || index)}>
                  <TableCell>
                    {String(row.sales_rep_name || row.full_name || row.sales_rep_id || "—")}
                  </TableCell>
                  <TableCell>{String(row.target_amount || 0)}</TableCell>
                  <TableCell>{String(row.actual_amount || row.net_sales || 0)}</TableCell>
                  <TableCell>{String(row.achievement_percent || 0)}%</TableCell>
                </TableRow>
              ))}
              {!performanceQuery.isPending && !performanceQuery.isError && performance.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                    No target achievement data.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
