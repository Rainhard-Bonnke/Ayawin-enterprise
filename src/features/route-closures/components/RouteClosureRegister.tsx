import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/StatusBadge";
import type { RouteClosureRecord } from "@/lib/api-v1";

type RouteClosureRegisterProps = {
  routeDate: string;
  closures: RouteClosureRecord[];
  loading: boolean;
  canReview: boolean;
  saving: boolean;
  reviewNotes: Record<string, string>;
  onDateChange: (value: string) => void;
  onReviewNoteChange: (id: string, value: string) => void;
  onReview: (closure: RouteClosureRecord, decision: "approve" | "reject") => void;
};

const money = (value: string | number | undefined) =>
  `KES ${Number(value || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function RouteClosureRegister({
  routeDate,
  closures,
  loading,
  canReview,
  saving,
  reviewNotes,
  onDateChange,
  onReviewNoteChange,
  onReview,
}: RouteClosureRegisterProps) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Route close register</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Submitted route totals are refreshed against current proof and posted receipt
            allocations during review.
          </p>
        </div>
        <div className="w-44 space-y-1">
          <Label htmlFor="register-date" className="text-xs">Service date</Label>
          <Input id="register-date" type="date" value={routeDate} onChange={(event) => onDateChange(event.target.value)} />
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-muted-foreground">Loading route closures…</div>
      ) : closures.length === 0 ? (
        <div className="border-y border-border py-12 text-center text-sm text-muted-foreground">
          No route closures for this service date.
        </div>
      ) : (
        <div className="overflow-x-auto border-y border-border">
          <table className="w-full min-w-245 text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3 font-medium">Route / driver</th>
                <th className="px-3 py-3 font-medium">Deliveries</th>
                <th className="px-3 py-3 font-medium">Invoice value</th>
                <th className="px-3 py-3 font-medium">Receipts matched</th>
                <th className="px-3 py-3 font-medium">Declared cash</th>
                <th className="px-3 py-3 font-medium">Variance</th>
                <th className="px-3 py-3 font-medium">Exceptions</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Review</th>
              </tr>
            </thead>
            <tbody>
              {closures.map((closure) => {
                const variance = Number(closure.collection_variance || 0);
                const needsNote = Math.abs(variance) > 0.005 || Number(closure.discrepancy_count) > 0;
                const note = reviewNotes[closure.id] || "";
                return (
                  <tr key={closure.id} className="border-t border-border align-top">
                    <td className="px-3 py-3">
                      <div className="font-semibold">{closure.route_code}</div>
                      <div className="text-xs text-muted-foreground">{closure.driver_name || "Driver"}</div>
                    </td>
                    <td className="px-3 py-3">{closure.delivery_count}</td>
                    <td className="px-3 py-3 tabular-nums">{money(closure.invoice_value)}</td>
                    <td className="px-3 py-3 tabular-nums">{money(closure.matched_collection)}</td>
                    <td className="px-3 py-3 tabular-nums">{money(closure.declared_collection)}</td>
                    <td className={`px-3 py-3 tabular-nums ${Math.abs(variance) > 0.005 ? "font-semibold text-amber-700" : ""}`}>
                      {money(variance)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {Number(closure.proof_pending_count) > 0 && <Badge variant="outline">{closure.proof_pending_count} proof pending</Badge>}
                        {Number(closure.discrepancy_count) > 0 && <Badge variant="outline">{closure.discrepancy_count} discrepancies</Badge>}
                        {Math.abs(variance) > 0.005 && <Badge variant="outline">Cash variance</Badge>}
                        {!Number(closure.proof_pending_count) && !Number(closure.discrepancy_count) && Math.abs(variance) <= 0.005 && <span className="text-muted-foreground">None</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={closure.status} /></td>
                    <td className="px-3 py-3">
                      {canReview && closure.status === "submitted" ? (
                        <div className="min-w-52 space-y-2">
                          <Textarea
                            aria-label={`Review note for ${closure.route_code}`}
                            value={note}
                            onChange={(event) => onReviewNoteChange(closure.id, event.target.value)}
                            placeholder={needsNote ? "Required to approve variance" : "Review note"}
                            className="min-h-16"
                          />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => onReview(closure, "approve")} disabled={saving || Number(closure.proof_pending_count) > 0 || (needsNote && !note.trim())}>
                              <Check className="mr-1 h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => onReview(closure, "reject")} disabled={saving || !note.trim()}>
                              <X className="mr-1 h-3.5 w-3.5" /> Reject
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{closure.review_note || closure.close_note || "—"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
