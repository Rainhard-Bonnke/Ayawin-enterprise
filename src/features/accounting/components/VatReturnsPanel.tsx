import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type VatReturn = Record<string, unknown>;

export function VatReturnsPanel({
  returns,
  onPrepare,
  onApprove,
  onLock,
}: {
  returns: VatReturn[];
  onPrepare: () => void;
  onApprove: (id: string) => void;
  onLock: (id: string) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>VAT Returns</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <Button variant="outline" onClick={onPrepare}>Prepare return for current period</Button>
          {returns.length === 0 ? (
            <div className="text-muted-foreground">No VAT returns have been prepared for this company.</div>
          ) : (
            <div className="space-y-2">
              {returns.map((row) => {
                const id = String(row.id);
                return (
                  <div key={id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium">{String(row.return_no || row.id)}</div>
                        <div className="text-xs text-muted-foreground">
                          {String(row.period_name || row.period_id || "Current period")}
                        </div>
                      </div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground">
                        {String(row.status || "draft")}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => onApprove(id)}>Approve</Button>
                      <Button variant="outline" size="sm" onClick={() => onLock(id)}>Lock</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Excise Duty Return</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="text-muted-foreground">
            Excise classifications and rates must be configured against current tax rules before a return can be calculated.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
