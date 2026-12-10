import { Check } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { KES } from "@/lib/format";

export type SupplierCreditRow = Record<string, unknown> & {
  id: string;
  credit_note_no: string;
  status: string;
  created_by: string;
  amount: number;
  journal_no?: string | null;
  vendor_name?: string | null;
  reference_no?: string | null;
  disposition_no?: string | null;
  bill_numbers?: string | null;
  supplier_invoice_no?: string | null;
  inventory_claim_amount?: number;
  vat_amount?: number;
  refund_amount?: number;
  unapplied_amount?: number;
  received_date?: string;
  credit_date?: string;
};

const money = (value: unknown) => KES(Number(value || 0));

export function SupplierCreditRegister({
  credits,
  loading,
  saving,
  userId,
  isAdmin,
  canApprove,
  onPost,
  onCancel,
}: {
  credits: SupplierCreditRow[];
  loading: boolean;
  saving: boolean;
  userId?: string | number;
  isAdmin: boolean;
  canApprove: boolean;
  onPost: (credit: SupplierCreditRow) => void;
  onCancel: (credit: SupplierCreditRow) => void;
}) {
  return (
    <Card className="rounded-2xl border-border/70 shadow-sm">
      <CardContent className="p-0">
        <div className="border-b p-5">
          <h2 className="font-semibold">Supplier return credit register</h2>
          <p className="text-sm text-muted-foreground">
            Posted notes reverse input VAT in the receipt month and settle to bills, bank refunds
            or the configured supplier-credit asset account. Inventory is not moved a second time.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Supplier credit note</th>
                <th className="px-3 py-3">Original invoice</th>
                <th className="px-3 py-3">Return claim</th>
                <th className="px-3 py-3">Bill allocations</th>
                <th className="px-3 py-3 text-right">Net / VAT</th>
                <th className="px-3 py-3 text-right">Refund / open</th>
                <th className="px-3 py-3">Received / status</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {credits.map((row) => {
                const isPreparer = String(row.created_by) === String(userId);
                const canCancel = isPreparer || isAdmin;
                return (
                  <tr key={row.id} className="border-t">
                    <td className="px-3 py-3 font-medium">
                      {row.credit_note_no}
                      <div className="text-xs text-muted-foreground">
                        {String(row.vendor_name)}{row.reference_no ? ` - ${row.reference_no}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-3">{String(row.supplier_invoice_no || "Legacy / unlinked")}</td>
                    <td className="px-3 py-3">{String(row.disposition_no)}</td>
                    <td className="px-3 py-3">{String(row.bill_numbers || "No bill allocation")}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {money(row.inventory_claim_amount)} / {money(row.vat_amount)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {money(row.refund_amount)} / {money(row.unapplied_amount)}
                    </td>
                    <td className="px-3 py-3">
                      <div>{String(row.received_date || row.credit_date || "").slice(0, 10)}</div>
                      <StatusBadge status={row.status} />
                      {row.journal_no && <div className="text-xs text-muted-foreground">{String(row.journal_no)}</div>}
                    </td>
                    <td className="px-3 py-3">
                      {row.status === "draft" && canApprove && !isPreparer ? (
                        <Button size="sm" disabled={saving} onClick={() => onPost(row)}>
                          <Check className="mr-1 h-4 w-4" />Post credit
                        </Button>
                      ) : row.status === "draft" && canCancel ? (
                        <Button size="sm" variant="outline" disabled={saving} onClick={() => onCancel(row)}>
                          Cancel draft
                        </Button>
                      ) : row.status === "draft" ? (
                        <span className="text-xs text-muted-foreground">Awaiting another approver</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && credits.length === 0 && (
                <tr><td colSpan={8} className="px-3 py-12 text-center text-muted-foreground">No supplier return credits have been recorded.</td></tr>
              )}
              {loading && (
                <tr><td colSpan={8} className="px-3 py-12 text-center text-muted-foreground" role="status">Loading supplier credit notes...</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
