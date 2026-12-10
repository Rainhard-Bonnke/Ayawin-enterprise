import { Check, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { InventoryFinding } from "@/lib/api-v1";

type InventoryFindingQueueProps = {
  findings: InventoryFinding[];
  loading?: boolean;
  analyzing?: boolean;
  error?: boolean;
  onAnalyze: () => void;
  onReview: (finding: InventoryFinding, status: "acknowledged" | "resolved") => void;
};

export function InventoryFindingQueue({
  findings,
  loading = false,
  analyzing = false,
  error = false,
  onAnalyze,
  onReview,
}: InventoryFindingQueueProps) {
  return (
    <Card className="mb-4 overflow-hidden border-primary/20 bg-gradient-to-br from-primary/[0.06] via-background to-background">
      <CardContent className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">Inventory review queue</div>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Rule-based stockout and reorder checks use current on-hand quantities and the last
                14 days of ledger issues. Review the evidence before taking action.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={onAnalyze}
            disabled={analyzing || loading || error}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${analyzing ? "animate-spin" : ""}`} />
            {analyzing ? "Checking stock…" : "Run stock checks"}
          </Button>
        </div>
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {findings.slice(0, 6).map((finding) => (
            <div
              key={finding.id}
              className="rounded-xl border border-border/70 bg-background/80 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-medium">{finding.title}</div>
                <Badge
                  variant={
                    finding.severity === "critical" || finding.severity === "high"
                      ? "destructive"
                      : "outline"
                  }
                >
                  {finding.severity}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{finding.finding}</p>
              <p className="mt-2 text-sm">
                <span className="font-medium">Next step:</span> {finding.recommendation}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Rule confidence {Math.round(finding.confidence * 100)}%
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onReview(finding, "acknowledged")}
                  >
                    Acknowledge
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onReview(finding, "resolved")}
                  >
                    <Check className="mr-1 h-3.5 w-3.5" /> Resolve
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {findings.length === 0 && (
            <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground md:col-span-2">
              {loading
                ? "Loading stock review queue…"
                : "No open rule findings. Run a stock check to review current exceptions."}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
