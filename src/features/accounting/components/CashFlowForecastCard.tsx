import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KES } from "@/lib/format";

export type CashFlowForecastItem = { label: string; value: number };

export function CashFlowForecastCard({ forecast }: { forecast: CashFlowForecastItem[] }) {
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Next 30 Days Cash Flow</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-4">
        {forecast.length ? (
          forecast.map((item) => (
            <div key={item.label} className="rounded-xl border border-border/70 bg-background/60 p-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{item.label}</div>
              <div className="mt-1 text-xl font-bold">{KES(item.value)}</div>
            </div>
          ))
        ) : (
          <div className="text-sm text-muted-foreground">
            Cash flow forecast is unavailable until bank balances and due movements are connected.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
