import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDate } from "@/lib/format";

type ReorderSuggestion = {
  sku: string;
  product: string;
  warehouse: string;
  qty: number;
};

type ExpiringStockItem = {
  sku: string;
  name: string;
  warehouse: string;
  expiry_date?: string | null;
};

type InventoryStockInsightsProps = {
  reorderRows: ReorderSuggestion[];
  expiringRows: ExpiringStockItem[];
  loading?: boolean;
  error?: boolean;
};

export function InventoryStockInsights({
  reorderRows,
  expiringRows,
  loading = false,
  error = false,
}: InventoryStockInsightsProps) {
  return (
    <div className="mb-4 grid gap-3 lg:grid-cols-2">
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">Reorder Draft</div>
              <div className="text-xs text-muted-foreground">
                Items below their configured reorder point; suggestion tops up to 2× that point.
              </div>
            </div>
            <Badge variant="outline">{reorderRows.length}</Badge>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            {reorderRows.slice(0, 4).map((row) => (
              <div
                key={`${row.sku}-${row.warehouse}`}
                className="rounded-lg border border-border/60 p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium">{row.product}</div>
                  <div className="text-xs text-muted-foreground">{row.warehouse}</div>
                </div>
                <div className="text-xs text-muted-foreground">Suggested qty: {row.qty}</div>
              </div>
            ))}
            {reorderRows.length === 0 && (
              <div className="rounded-lg border border-border/60 p-3 text-xs text-muted-foreground">
                {loading
                  ? "Loading reorder recommendations…"
                  : error
                    ? "Reorder recommendations could not be loaded."
                    : "No items are at or below their reorder point."}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">Expiry Watch</div>
              <div className="text-xs text-muted-foreground">
                Batches with expiry dates from live stock records
              </div>
            </div>
            <Badge variant="outline">{expiringRows.length}</Badge>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            {expiringRows.slice(0, 4).map((row) => (
              <div
                key={`${row.sku}-${row.warehouse}`}
                className="rounded-lg border border-border/60 p-2"
              >
                <div className="font-medium">{row.name}</div>
                <div className="text-xs text-muted-foreground">
                  {row.warehouse} · {row.expiry_date ? fmtDate(row.expiry_date) : "-"}
                </div>
              </div>
            ))}
            {expiringRows.length === 0 && (
              <div className="rounded-lg border border-border/60 p-3 text-xs text-muted-foreground">
                Expiry balances are not returned by the stock service yet. Record lot and expiry
                details on receipt; batch balances require lot-level issue tracking.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
