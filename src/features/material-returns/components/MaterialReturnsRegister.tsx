import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type MaterialIssueRegisterRow = {
  id: string;
  issue_no: string;
  issue_date: string;
  recipient_name: string;
  request_no: string;
  status?: string;
  quantity?: number;
};

type MaterialReturnRegisterRow = Record<string, unknown> & {
  id?: string;
  return_no?: string;
  return_date?: string;
  issue_no?: string;
  recipient_name?: string;
  reason?: string;
  quantity?: number | string;
  damaged_lines?: number | string;
  status?: string;
};

export function MaterialReturnsRegister({
  issues,
  returns,
  loading,
  canReceiveReturn,
  onReceiveReturn,
}: {
  issues: MaterialIssueRegisterRow[];
  returns: MaterialReturnRegisterRow[];
  loading: boolean;
  canReceiveReturn: boolean;
  onReceiveReturn: (issue: MaterialIssueRegisterRow) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Issues with returnable stock" value={issues.length} />
        <Metric label="Returns recorded" value={returns.length} />
        <Metric
          label="Damaged return lines"
          value={returns.reduce((sum, row) => sum + Number(row.damaged_lines || 0), 0)}
        />
      </div>
      <Card className="rounded-2xl border-border/70 shadow-sm">
        <CardContent className="space-y-3 p-5">
          <div>
            <h2 className="font-semibold">Posted material issues</h2>
            <p className="text-sm text-muted-foreground">
              A return cannot exceed quantities previously issued less earlier returns.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[800px] text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-3">Issue</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Requisition</th>
                  <th className="px-3 py-3">Recipient</th>
                  <th className="px-3 py-3">Quantity issued</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading && !issues.length && (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-muted-foreground">
                      Loading posted material issues...
                    </td>
                  </tr>
                )}
                {issues
                  .filter((issue) => issue.status === "posted")
                  .map((issue) => (
                    <tr key={issue.id} className="border-t">
                      <td className="px-3 py-3 font-semibold">{issue.issue_no}</td>
                      <td className="px-3 py-3">
                        {new Date(issue.issue_date).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-3">{issue.request_no}</td>
                      <td className="px-3 py-3">{issue.recipient_name}</td>
                      <td className="px-3 py-3">
                        {Number(issue.quantity || 0).toLocaleString()}
                      </td>
                      <td className="px-3 py-3">
                        {canReceiveReturn && (
                          <Button size="sm" variant="outline" onClick={() => onReceiveReturn(issue)}>
                            Receive return
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                {!loading && !issues.some((issue) => issue.status === "posted") && (
                  <tr>
                    <td colSpan={6} className="px-3 py-12 text-center text-muted-foreground">
                      No posted material issues are available for return.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      <Card className="rounded-2xl border-border/70 shadow-sm">
        <CardContent className="space-y-3 p-5">
          <div>
            <h2 className="font-semibold">Material return register</h2>
            <p className="text-sm text-muted-foreground">
              Return entries preserve condition and source issue for audit and follow-up.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[800px] text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-3">Return</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Source issue</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-3 py-3 text-right">Units</th>
                  <th className="px-3 py-3">Damaged lines</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading && !returns.length && (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">
                      Loading material returns...
                    </td>
                  </tr>
                )}
                {returns.map((row) => (
                  <tr key={String(row.id)} className="border-t">
                    <td className="px-3 py-3 font-semibold">{String(row.return_no)}</td>
                    <td className="px-3 py-3">
                      {new Date(String(row.return_date)).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-3">
                      {String(row.issue_no)} · {String(row.recipient_name)}
                    </td>
                    <td className="px-3 py-3">{String(row.reason)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {Number(row.quantity).toLocaleString()}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={Number(row.damaged_lines) ? "destructive" : "secondary"}>
                        {Number(row.damaged_lines)}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="secondary">{String(row.status)}</Badge>
                    </td>
                  </tr>
                ))}
                {!loading && !returns.length && (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">
                      No material returns recorded yet.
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
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
        <div className="mt-1 text-2xl font-bold tabular-nums">{value.toLocaleString()}</div>
      </CardContent>
    </Card>
  );
}
