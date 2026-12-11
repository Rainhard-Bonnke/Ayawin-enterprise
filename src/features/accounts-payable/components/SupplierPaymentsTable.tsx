import { ArrowUpRight } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KES } from "@/lib/format";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";

export type SupplierPaymentRow = Record<string, unknown>;

type SupplierPaymentsTableProps = {
  payments: SupplierPaymentRow[];
  loading?: boolean;
  canApprove?: boolean;
  onPost: (payment: SupplierPaymentRow) => void;
};

export function SupplierPaymentsTable({
  payments,
  loading = false,
  canApprove = false,
  onPost,
}: SupplierPaymentsTableProps) {
  return (
    <Card className="rounded-2xl border-border/70 bg-background/70 shadow-sm">
      <CardContent className="p-0">
        <div className="border-b border-border/70 p-5">
          <h2 className="font-semibold">Supplier payment register</h2>
          <p className="text-sm text-muted-foreground">
            Payment drafts require approval before posting; posted payments link to a GL journal.
          </p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment #</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => {
                const approvalHistory = Array.isArray(payment.approval_history)
                  ? payment.approval_history as Array<Record<string, unknown>>
                  : [];
                const latestByType = new Map<string, Record<string, unknown>>();
                for (const approval of approvalHistory) {
                  latestByType.set(String(approval.document_type || ""), approval);
                }
                const currentApprovals = [...latestByType.values()];
                const awaitingApproval = currentApprovals.some((approval) => approval.status === "pending");
                const approvalsComplete = currentApprovals.length > 0
                  && currentApprovals.every((approval) => approval.status === "approved");
                const incompleteApproval = currentApprovals.find((approval) => approval.status !== "approved");
                const displayStatus = awaitingApproval
                  ? "Pending approval"
                  : incompleteApproval
                    ? `Approval ${String(incompleteApproval.status)}`
                    : String(payment.status);
                return (
                <TableRow key={String(payment.id)}>
                  <TableCell className="font-medium">{String(payment.payment_no)}</TableCell>
                  <TableCell>{String(payment.vendor_name)}</TableCell>
                  <TableCell>{String(payment.payment_date).slice(0, 10)}</TableCell>
                  <TableCell>{String(payment.reference_no || "—")}</TableCell>
                  <TableCell>
                    <StatusBadge status={displayStatus} />
                    {approvalHistory.map((approval, index) => (
                      <details key={`${String(payment.id)}-${index}`} className="mt-1 text-xs">
                        <summary className="cursor-pointer text-primary">Approval timeline</summary>
                        <div className="space-y-1 py-1">
                          <p>{String(approval.document_type || "Approval")} · {String(approval.status)}</p>
                          <ApprovalTimeline actions={approval.actions} />
                        </div>
                      </details>
                    ))}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {KES(Number(payment.amount))}
                  </TableCell>
                  <TableCell className="text-right">
                    {payment.status === "draft" && canApprove && approvalsComplete ? (
                      <Button size="sm" variant="outline" onClick={() => onPost(payment)}>
                        Post <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {String(payment.journal_no || "—")}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
                );
              })}
              {loading && (
                <TableRow>
                  <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                    Loading supplier payments…
                  </TableCell>
                </TableRow>
              )}
              {!payments.length && !loading && (
                <TableRow>
                  <TableCell colSpan={7} className="h-20 text-center text-muted-foreground">
                    No supplier payments recorded.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
