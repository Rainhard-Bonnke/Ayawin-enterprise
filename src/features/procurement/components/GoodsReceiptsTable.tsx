import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import type { BackendGoodsReceipt } from "@/lib/api-types";
import { fmtDate } from "@/lib/format";

export function GoodsReceiptsTable({ receipts }: { receipts: BackendGoodsReceipt[] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4">
          <h2 className="font-semibold">Goods receipt history</h2>
          <p className="text-sm text-muted-foreground">
            Posted receipts update stock and create the procurement audit trail.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>GRN</TableHead>
              <TableHead>Purchase order</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {receipts.map((receipt) => (
              <TableRow key={receipt.id}>
                <TableCell className="font-mono text-xs">{receipt.grn_number}</TableCell>
                <TableCell>{receipt.po_number || "—"}</TableCell>
                <TableCell>
                  {receipt.receipt_date ? fmtDate(receipt.receipt_date) : "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge status={receipt.status || "Posted"} />
                </TableCell>
              </TableRow>
            ))}
            {!receipts.length && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                  No goods receipts posted yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
