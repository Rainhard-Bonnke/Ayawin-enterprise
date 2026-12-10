import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Check, ClipboardList, Send, X } from "lucide-react";

export type MaterialRequisitionRow = Record<string, unknown> & {
  id: string;
  request_no?: string;
  requested_by?: string;
  requester_name?: string;
  created_at?: string;
  purpose?: string;
  requesting_department?: string;
  warehouse_name?: string;
  required_date?: string | null;
  line_count?: number | string;
  requested_units?: number | string;
  issued_units?: number | string;
  status?: string;
};

export function MaterialRequisitionsRegister({
  rows,
  userId,
  canCreate,
  canApprove,
  loading,
  onSubmit,
  onReview,
}: {
  rows: MaterialRequisitionRow[];
  userId?: string;
  canCreate: boolean;
  canApprove: boolean;
  loading: boolean;
  onSubmit: (id: string) => void;
  onReview: (id: string, decision: "approve" | "reject") => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Awaiting approval" value={rows.filter((row) => row.status === "submitted").length} />
        <Metric
          label="Approved to issue"
          value={rows.filter((row) => ["approved", "partially_issued"].includes(String(row.status))).length}
        />
        <Metric label="Issued this register" value={rows.filter((row) => row.status === "issued").length} />
      </div>
      <Card className="rounded-2xl border-border/70 shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Requesting department</th>
                  <th className="px-4 py-3">Stock location</th>
                  <th className="px-4 py-3">Required date</th>
                  <th className="px-4 py-3 text-right">Lines / units</th>
                  <th className="px-4 py-3 text-right">Issued</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Workflow</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{String(row.request_no)}</div>
                      <div className="text-xs text-muted-foreground">
                        {String(row.requester_name || "")} · {" "}
                        {row.created_at ? new Date(String(row.created_at)).toLocaleDateString() : ""}
                      </div>
                      <div className="mt-1 max-w-[300px] truncate text-xs text-muted-foreground" title={String(row.purpose)}>
                        {String(row.purpose)}
                      </div>
                    </td>
                    <td className="px-4 py-3">{String(row.requesting_department || "—")}</td>
                    <td className="px-4 py-3">{String(row.warehouse_name || "—")}</td>
                    <td className="px-4 py-3">
                      {row.required_date ? new Date(String(row.required_date)).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {String(row.line_count ?? 0)} / {Number(row.requested_units ?? 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {Number(row.issued_units ?? 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3"><Status status={String(row.status || "unknown")} /></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {row.status === "draft" && row.requested_by === userId && canCreate && (
                          <Button size="sm" variant="outline" onClick={() => onSubmit(row.id)}>
                            <Send className="mr-1.5 h-3.5 w-3.5" /> Submit
                          </Button>
                        )}
                        {row.status === "submitted" && canApprove && (
                          <>
                            <Button size="sm" onClick={() => onReview(row.id, "approve")}>
                              <Check className="mr-1.5 h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => onReview(row.id, "reject")}>
                              <X className="mr-1.5 h-3.5 w-3.5" /> Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !rows.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center text-muted-foreground">
                      <ClipboardList className="mx-auto mb-2 h-8 w-8 opacity-50" />
                      No material requisitions yet. Create a request for stock that will be consumed internally.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center text-muted-foreground">
                      Loading requisitions...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card className="rounded-2xl border-border/70">
      <CardContent className="p-4">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}

function Status({ status }: { status: string }) {
  return (
    <Badge variant={status === "rejected" || status === "cancelled" ? "destructive" : status === "submitted" ? "outline" : "secondary"}>
      {status.replaceAll("_", " ")}
    </Badge>
  );
}
