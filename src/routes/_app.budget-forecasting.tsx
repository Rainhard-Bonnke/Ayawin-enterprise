import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { v1Api, type BudgetForecastResponse } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { hasPermission } from "@/lib/rbac";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";

export const Route = createFileRoute("/_app/budget-forecasting")({
  component: BudgetForecastingPage,
  head: () => ({ meta: [{ title: "Budget & Forecasting — Ayawin Stock Solution" }] }),
});

const KES = (value: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function BudgetForecastingPage() {
  const { token, user } = useAuth();
  const [periodStart, setPeriodStart] = useState("2026-01-01");
  const [periodEnd, setPeriodEnd] = useState("2026-12-31");

  const forecastQuery = useList(
    queryKeys.finance.budgetForecast({ periodStart, periodEnd }),
    async ({ signal }) =>
      v1Api.finance.budgetForecast(token!, { period_start: periodStart, period_end: periodEnd }, signal),
    {
      enabled: Boolean(token && periodStart && periodEnd && periodStart <= periodEnd),
    },
  );

  const submitBudgetAction = useAction({
    mutationFn: (id: string) => v1Api.finance.submitBudgetLine(token!, id),
    invalidate: [queryKeys.finance.budgetForecast({ periodStart, periodEnd })],
  });
  const summary: BudgetForecastResponse = forecastQuery.data ?? {
    metrics: { total_budget: 0, total_actual: 0, total_forecast: 0, variance: 0 },
    filters: { periodStart, periodEnd, limit: 24 },
    assumptions: [],
    lines: [],
  };
  const lines = summary.lines ?? EMPTY_ARRAY;
  const assumptions = summary.assumptions ?? EMPTY_ARRAY;
  const totalBudget = summary.metrics.total_budget;
  const totalActual = summary.metrics.total_actual;
  const totalForecast = summary.metrics.total_forecast;
  const variance = summary.metrics.variance;
  const canSubmit = hasPermission(user, "finance.budget_and_forecasting.create");
  const submitBudgetLine = async (id: string) => {
    try {
      await submitBudgetAction.mutateAsync(id);
      toast.success("Budget submitted for approval");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit budget");
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Budget & Forecasting"
        description="Monitor budget performance, branch variance, and short-term forecasting against actual operating results."
      />

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="budget-period-start">From</Label>
          <Input
            id="budget-period-start"
            type="date"
            value={periodStart}
            onChange={(event) => setPeriodStart(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="budget-period-end">To</Label>
          <Input
            id="budget-period-end"
            type="date"
            value={periodEnd}
            onChange={(event) => setPeriodEnd(event.target.value)}
          />
        </div>
      </div>

      {periodStart > periodEnd && (
        <p role="alert" className="text-sm text-destructive">
          The budget start date must be on or before the end date.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{KES(totalBudget)}</div>
            <div className="text-sm text-muted-foreground">Approved operating budget</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Actual YTD</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{KES(totalActual)}</div>
            <div className="text-sm text-muted-foreground">Performance to date</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Forecast</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{KES(totalForecast)}</div>
            <div className="text-sm text-muted-foreground">Projected year end</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Variance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{KES(variance)}</div>
            <div className="text-sm text-muted-foreground">Actual vs approved budget</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Department budget variance</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Budget</TableHead>
                <TableHead className="text-right">Actual</TableHead>
                <TableHead className="text-right">Forecast</TableHead>
                <TableHead className="text-right">Variance</TableHead>
                <TableHead>Performance</TableHead>
                <TableHead>Approval</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forecastQuery.isPending && (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">Loading budget data…</TableCell></TableRow>
              )}
              {!forecastQuery.isPending && lines.length === 0 && (
                <TableRow><TableCell colSpan={8} className="py-8 text-center text-muted-foreground">No budget lines for this period.</TableCell></TableRow>
              )}
              {lines.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.department}</TableCell>
                  <TableCell className="text-right">{KES(row.budget)}</TableCell>
                  <TableCell className="text-right">{KES(row.actual)}</TableCell>
                  <TableCell className="text-right">{KES(row.forecast)}</TableCell>
                  <TableCell className="text-right">{KES(row.actual - row.budget)}</TableCell>
                  <TableCell>
                    <span
                      className={[
                        "inline-flex rounded-full px-2 py-1 text-xs font-medium",
                        row.status === "Watch"
                          ? "bg-amber-100 text-amber-800"
                          : row.status === "Ahead"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700",
                      ].join(" ")}
                    >
                      {row.status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div>{row.approval_status.replace(/_/g, " ")}</div>
                    {row.approval_history.map((approval, index) => (
                      <details key={`${row.id}-${index}`} className="mt-1 text-xs">
                        <summary className="cursor-pointer text-primary">Approval timeline</summary>
                        <ApprovalTimeline actions={approval.actions} />
                      </details>
                    ))}
                  </TableCell>
                  <TableCell>
                    {canSubmit && ["draft", "rejected"].includes(row.approval_status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={submitBudgetAction.isPending}
                        onClick={() => void submitBudgetLine(row.id)}
                      >
                        Submit for approval
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {assumptions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Forecast assumptions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {assumptions.map((item) => (
                <div key={item.label} className="rounded-lg border border-border bg-muted/30 p-4">
                  <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                    {item.label}
                  </div>
                  <div className="mt-2 text-lg font-semibold">{item.value}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {forecastQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {forecastQuery.error.message}
        </p>
      )}
    </div>
  );
}
