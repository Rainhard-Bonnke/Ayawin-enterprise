import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function FiscalYearSetupPanel({
  yearLabel,
  yearStart,
  yearEnd,
  creating,
  onYearLabelChange,
  onYearStartChange,
  onYearEndChange,
  onCreate,
}: {
  yearLabel: string;
  yearStart: string;
  yearEnd: string;
  creating: boolean;
  onYearLabelChange: (value: string) => void;
  onYearStartChange: (value: string) => void;
  onYearEndChange: (value: string) => void;
  onCreate: () => void;
}) {
  return (
    <Card className="mb-4">
      <CardHeader><CardTitle>Fiscal year setup</CardTitle></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-4">
        <div className="space-y-2">
          <label htmlFor="fiscal-year-label" className="text-sm font-medium">Year label</label>
          <Input id="fiscal-year-label" value={yearLabel} onChange={(event) => onYearLabelChange(event.target.value)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="fiscal-year-start" className="text-sm font-medium">Start date</label>
          <Input id="fiscal-year-start" type="date" value={yearStart} onChange={(event) => onYearStartChange(event.target.value)} />
        </div>
        <div className="space-y-2">
          <label htmlFor="fiscal-year-end" className="text-sm font-medium">End date</label>
          <Input id="fiscal-year-end" type="date" value={yearEnd} onChange={(event) => onYearEndChange(event.target.value)} />
        </div>
        <div className="flex items-end">
          <Button disabled={creating} onClick={onCreate}>{creating ? "Creating…" : "Create year"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
