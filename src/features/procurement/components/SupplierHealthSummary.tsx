import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { BackendSupplier } from "@/lib/api-types";
import { KES } from "@/lib/format";
import { supplierScoreFromBalances } from "@/lib/smartSignals";

export function SupplierHealthSummary({
  suppliers,
  loading,
}: {
  suppliers: BackendSupplier[];
  loading: boolean;
}) {
  const summarySuppliers = suppliers.slice(0, 3);

  return (
    <Card className="mb-4">
      <CardContent className="grid gap-3 p-4 md:grid-cols-3">
        {summarySuppliers.map((supplier) => {
          const score = supplierScoreFromBalances(
            Number(supplier.balance || 0),
            Number(supplier.credit_limit || 0),
          );
          return (
            <div
              key={supplier.id}
              className="rounded-xl border border-border/70 bg-background/60 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{supplier.name}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {supplier.kra_pin}
                  </div>
                </div>
                <Badge variant="outline">{score.score}</Badge>
              </div>
              <div className="mt-3 grid gap-1 text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>Terms</span>
                  <span className="font-medium text-foreground">
                    {supplier.payment_terms || "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Credit</span>
                  <span className="font-medium text-foreground">
                    {KES(Number(supplier.credit_limit || 0))}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Balance</span>
                  <span className="font-semibold text-foreground">
                    {KES(Number(supplier.balance || 0))}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {summarySuppliers.length === 0 && (
          <div className="col-span-full py-6 text-center text-sm text-muted-foreground">
            {loading ? "Loading suppliers..." : "No suppliers available."}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
