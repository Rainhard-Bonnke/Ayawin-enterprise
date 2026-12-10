import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FinancePeriodCloseChecklist } from "@/lib/api-v1";
import { KES } from "@/lib/format";
import { CircleAlert, CircleCheck, ShieldCheck } from "lucide-react";

export function PeriodCloseChecklistCard({ loading, checklist }: {
  loading: boolean;
  checklist: Pick<FinancePeriodCloseChecklist, "ready_to_close" | "checks"> | null;
}) {
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {checklist?.ready_to_close ? <ShieldCheck className="h-4 w-4 text-emerald-700" /> : <CircleAlert className="h-4 w-4 text-amber-700" />}
          Period close checklist
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">Checking period controls…</p>
        ) : checklist ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {checklist.ready_to_close
                ? "All required finance checks are clear. A finance approver can close this period."
                : "Resolve the listed exceptions before closing this period."}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {checklist.checks.map((check) => (
                <li key={check.code} className="flex items-start gap-2 text-sm">
                  {check.blocked ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />}
                  <span className={check.blocked ? "text-amber-800" : "text-muted-foreground"}>
                    {check.label}: {" "}
                    {check.code === "trial_balance_difference" ? KES(check.amount || 0) : check.count.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Close readiness is unavailable; refresh the period before attempting to close it.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
