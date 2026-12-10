import { Card, CardContent } from "@/components/ui/card";

export function AssetSummaryCards({ activeCount, disposedCount, grossValue, monthlyCharge }: {
  activeCount: number;
  disposedCount: number;
  grossValue: string;
  monthlyCharge: string;
}) {
  const cards = [
    { label: "Registered assets", value: String(activeCount), detail: `${disposedCount} disposed` },
    { label: "Acquisition value", value: grossValue, detail: "Active asset register" },
    { label: "Monthly depreciation", value: monthlyCharge, detail: "Straight-line estimate" },
  ];
  return <div className="grid gap-4 sm:grid-cols-3">
    {cards.map((card) => <Card key={card.label}><CardContent className="p-4">
      <div className="text-xs text-muted-foreground">{card.label}</div>
      <div className="mt-2 text-xl font-semibold tabular-nums">{card.value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{card.detail}</div>
    </CardContent></Card>)}
  </div>;
}
