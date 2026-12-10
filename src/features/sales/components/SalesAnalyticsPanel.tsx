import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { SalesAnalytics } from "@/lib/api-types";
import { KES } from "@/lib/format";

export function SalesAnalyticsPanel({
  analytics,
  loading,
  error,
  onRetry,
}: {
  analytics: SalesAnalytics | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return <p className="py-8 text-center text-sm text-muted-foreground" role="status">Loading sales analytics…</p>;
  }
  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-4 text-sm text-destructive" role="alert">
        <span>{error}</span>
        <Button size="sm" variant="ghost" onClick={onRetry}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardContent className="p-4">
          <h2 className="font-semibold">Order status summary</h2>
          <div className="mt-4 grid gap-2">
            {analytics?.orders_by_status.map((row) => (
              <div key={row.status} className="flex items-center justify-between border-b border-border py-2 text-sm">
                <span className="capitalize">{row.status}</span>
                <span className="font-medium">{row.count} orders · {KES(Number(row.total || 0))}</span>
              </div>
            ))}
            {!analytics || analytics.orders_by_status.length === 0 ? (
              <p className="text-sm text-muted-foreground">No order activity available.</p>
            ) : null}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <h2 className="font-semibold">Invoice exposure</h2>
          <div className="mt-4 grid gap-2">
            {analytics?.invoices_by_status.map((row) => (
              <div key={row.status} className="flex items-center justify-between border-b border-border py-2 text-sm">
                <span className="capitalize">{row.status}</span>
                <span className="font-medium">{row.count} invoices · {KES(Number(row.total || 0))}</span>
              </div>
            ))}
            {!analytics || analytics.invoices_by_status.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invoice exposure available.</p>
            ) : null}
            <div className="mt-3 flex items-center justify-between rounded-md bg-muted p-3 text-sm">
              <span>Weighted pipeline</span>
              <strong>{KES(Number(analytics?.pipeline_forecast || 0))}</strong>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
