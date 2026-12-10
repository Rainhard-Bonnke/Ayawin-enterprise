import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FinancePeriod } from "@/lib/api-v1";

export function FiscalPeriodControls({
  periods,
  periodId,
  closeReason,
  closing,
  loadingChecklist,
  canClose,
  onPeriodChange,
  onReasonChange,
  onClose,
}: {
  periods: Pick<FinancePeriod, "id" | "name" | "status">[];
  periodId: string;
  closeReason: string;
  closing: boolean;
  loadingChecklist: boolean;
  canClose: boolean;
  onPeriodChange: (id: string) => void;
  onReasonChange: (reason: string) => void;
  onClose: () => void;
}) {
  const openPeriod = periods.find((period) => period.id === periodId)?.status === "open";
  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
    <div className="text-sm font-medium">Fiscal period</div>
    <Select value={periodId} onValueChange={onPeriodChange}>
      <SelectTrigger className="w-56" aria-label="Select fiscal period"><SelectValue placeholder="Select period" /></SelectTrigger>
      <SelectContent>{periods.map((period) => <SelectItem key={period.id} value={period.id}>
        {period.name} - {period.status}
      </SelectItem>)}</SelectContent>
    </Select>
    {openPeriod && <input
      aria-label="Period close reason"
      value={closeReason}
      onChange={(event) => onReasonChange(event.target.value)}
      placeholder="Reason for closing"
      className="h-9 w-56 rounded-md border border-input bg-background px-3 text-sm"
    />}
    {openPeriod && <Button variant="outline" disabled={closing || loadingChecklist || !canClose || !closeReason.trim()} onClick={onClose}>
      {closing ? "Closing..." : "Close period"}
    </Button>}
  </div>;
}
