import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FinancePeriodCloseChecklist } from "@/lib/api-v1";
import { KES } from "@/lib/format";

type VatReturnSummary = {
  status?: unknown;
  filing_status?: unknown;
};

function formatStatus(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function FinancialCloseReadiness({
  checklist,
  checklistLoading,
  checklistError,
  vatReturn,
  vatLoading,
  vatError,
}: {
  checklist: FinancePeriodCloseChecklist | null;
  checklistLoading: boolean;
  checklistError?: string | null;
  vatReturn: VatReturnSummary | null;
  vatLoading: boolean;
  vatError?: string | null;
}) {
  const clearedChecks = checklist?.checks.filter((check) => !check.blocked).length ?? 0;
  const blockingChecks = checklist?.checks.filter((check) => check.blocked).length ?? 0;
  const trialBalanceCheck = checklist?.checks.find(
    (check) => check.code === "trial_balance_difference",
  );
  const vatStatus = vatReturn
    ? `${formatStatus(String(vatReturn.status || "unknown"))}${vatReturn.filing_status === "working_paper_only" ? " · working paper only" : ""}`
    : "Not prepared";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Management pack readiness</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Trial balance</div>
            <div className="mt-2 text-lg font-semibold">
              {checklistLoading
                ? "Checking…"
                : checklistError
                  ? "Unavailable"
                  : trialBalanceCheck
                    ? trialBalanceCheck.blocked
                      ? "Review needed"
                      : "Balanced"
                    : "Not checked"}
            </div>
            {trialBalanceCheck && (
              <div className="mt-1 text-xs text-muted-foreground">
                Difference: {KES(trialBalanceCheck.amount ?? 0)}
              </div>
            )}
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">VAT return</div>
            <div className="mt-2 text-lg font-semibold">
              {vatLoading ? "Loading…" : vatError ? "Unavailable" : vatStatus}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Close checklist</div>
            <div className="mt-2 text-lg font-semibold">
              {checklistLoading
                ? "Checking…"
                : checklistError
                  ? "Unavailable"
                  : checklist
                    ? checklist.ready_to_close
                      ? "Ready to close"
                      : `${blockingChecks} blocking ${blockingChecks === 1 ? "check" : "checks"}`
                    : "No checklist available for this period."}
            </div>
            {checklist && !checklistLoading && !checklistError && (
              <div className="mt-1 text-xs text-muted-foreground">
                {clearedChecks}/{checklist.checks.length} checks clear
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
