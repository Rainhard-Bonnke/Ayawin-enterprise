import { Card, CardContent } from "@/components/ui/card";
import { KES } from "@/lib/format";

type InventorySummaryCardsProps = {
  totalValue: number;
  skuCount: number;
  lowStockCount: number;
  expiryCount: number;
  hasExpiry: boolean;
  loading?: boolean;
  error?: boolean;
};

export function InventorySummaryCards({
  totalValue,
  skuCount,
  lowStockCount,
  expiryCount,
  hasExpiry,
  loading = false,
  error = false,
}: InventorySummaryCardsProps) {
  const unavailableValue = loading ? "Loading" : error ? "Unavailable" : null;
  const cards = [
    { label: "Stock Value · all locations", value: unavailableValue ?? KES(totalValue) },
    { label: "Unique SKUs", value: unavailableValue ?? String(skuCount) },
    { label: "Below Reorder Point", value: unavailableValue ?? String(lowStockCount) },
    {
      label: "Expiry Tracking",
      value: unavailableValue ?? (hasExpiry ? String(expiryCount) : "Not available"),
    },
  ];

  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{card.label}</div>
            <div className="mt-1 text-2xl font-bold">{card.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
