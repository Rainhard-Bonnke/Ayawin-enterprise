import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { KES } from "@/lib/format";
import type { ReceivingLine } from "../types";

export function GoodsReceiptDialog({
  open,
  orderNumber,
  lines,
  receivedDate,
  notes,
  saving,
  onOpenChange,
  onLineChange,
  onReceivedDateChange,
  onNotesChange,
  onSubmit,
}: {
  open: boolean;
  orderNumber: string;
  lines: ReceivingLine[];
  receivedDate: string;
  notes: string;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onLineChange: (lineId: string, patch: Partial<ReceivingLine>) => void;
  onReceivedDateChange: (date: string) => void;
  onNotesChange: (notes: string) => void;
  onSubmit: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl">
        {open && (
          <>
            <DialogHeader>
              <DialogTitle>Receive purchase order {orderNumber}</DialogTitle>
              <DialogDescription>
                Enter actual received quantities. Partial receipts are allowed; excess over the
                approved order is blocked.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="grn-received-date">Received date</Label>
                <Input
                  id="grn-received-date"
                  type="date"
                  value={receivedDate}
                  onChange={(event) => onReceivedDateChange(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="grn-notes">Inspection / discrepancy notes</Label>
                <Input
                  id="grn-notes"
                  value={notes}
                  onChange={(event) => onNotesChange(event.target.value)}
                  maxLength={1000}
                  placeholder="Short, damaged, rejected, or other inspection notes"
                />
              </div>
            </div>
            <div className="max-h-[55vh] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Ordered</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Open</TableHead>
                    <TableHead>Receive now</TableHead>
                    <TableHead>Inspection</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead className="text-right">PO unit cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <TableRow key={line.po_line_id}>
                      <TableCell className="min-w-44 font-medium">
                        {line.item_code}
                        <div className="text-xs text-muted-foreground">{line.item_name}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {line.ordered_quantity}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {line.received_before}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {line.remaining_quantity}
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Receive quantity ${line.item_code}`}
                          type="number"
                          min="0"
                          max={line.remaining_quantity}
                          step="0.0001"
                          value={line.receive_quantity}
                          onChange={(event) =>
                            onLineChange(line.po_line_id, { receive_quantity: event.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <select
                          aria-label={`Inspection ${line.item_code}`}
                          className="h-10 rounded-md border border-input bg-background px-2 text-sm"
                          value={line.inspection_status}
                          onChange={(event) =>
                            onLineChange(line.po_line_id, {
                              inspection_status: event.target.value as ReceivingLine["inspection_status"],
                            })
                          }
                        >
                          <option value="accept">Accept</option>
                          <option value="quarantine">Quarantine</option>
                          <option value="reject">Reject</option>
                        </select>
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Inspection reason ${line.item_code}`}
                          value={line.inspection_reason}
                          onChange={(event) =>
                            onLineChange(line.po_line_id, { inspection_reason: event.target.value })
                          }
                          placeholder={line.inspection_status === "accept" ? "Optional" : "Required"}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Batch ${line.item_code}`}
                          value={line.batch_no}
                          onChange={(event) =>
                            onLineChange(line.po_line_id, { batch_no: event.target.value })
                          }
                          placeholder={line.lot_tracking_enabled ? "Required" : "Optional"}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          aria-label={`Expiry ${line.item_code}`}
                          type="date"
                          value={line.expiry_date}
                          onChange={(event) =>
                            onLineChange(line.po_line_id, { expiry_date: event.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{KES(line.unit_cost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground">
              Items flagged for lot or expiry tracking require valid lot details. This receipt uses
              the approved PO cost; price variances need a separate review workflow.
            </p>
            <DialogFooter>
              <Button
                variant="outline"
                disabled={saving}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button disabled={saving} onClick={onSubmit}>
                {saving ? "Posting GRN…" : "Post goods receipt"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
