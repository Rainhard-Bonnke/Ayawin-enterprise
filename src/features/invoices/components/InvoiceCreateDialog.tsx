import type { Dispatch, SetStateAction } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BackendCustomer, BackendMasterItem } from "@/lib/api-types";
import { KES } from "@/lib/format";

export type InvoiceDraftForm = {
  customer_id: string;
  invoice_date: string;
  due_date: string;
  lines: Array<{ item_id: string; quantity: string; unit_price: string }>;
};

type InvoiceCreateDialogProps = {
  open: boolean;
  form: InvoiceDraftForm;
  customers: BackendCustomer[];
  items: BackendMasterItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  taxLoading: boolean;
  taxReady: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onFormChange: Dispatch<SetStateAction<InvoiceDraftForm>>;
  onSubmit: () => void;
};

const emptyLine = () => ({ item_id: "", quantity: "1", unit_price: "" });

export function InvoiceCreateDialog({
  open, form, customers, items, subtotal, taxAmount, totalAmount, taxLoading, taxReady, saving,
  onOpenChange, onFormChange, onSubmit,
}: InvoiceCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New tax invoice</DialogTitle>
          <DialogDescription>Creates a draft invoice, posts it, and records AR in the ledger.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="space-y-1.5">
            <Label>Customer</Label>
            <Select value={form.customer_id} onValueChange={(value) => onFormChange((previous) => ({ ...previous, customer_id: value }))}>
              <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
              <SelectContent>{customers.map((customer) => <SelectItem key={customer.id} value={String(customer.id)}>{customer.name} {customer.kra_pin ? `(${customer.kra_pin})` : ""}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Invoice date</Label><Input type="date" value={form.invoice_date} onChange={(event) => onFormChange((previous) => ({ ...previous, invoice_date: event.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Due date</Label><Input type="date" value={form.due_date} onChange={(event) => onFormChange((previous) => ({ ...previous, due_date: event.target.value }))} /></div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><Label>Line items</Label><Button type="button" variant="outline" size="sm" onClick={() => onFormChange((previous) => ({ ...previous, lines: [...previous.lines, emptyLine()] }))}><Plus className="mr-1 h-3 w-3" />Add line</Button></div>
            {form.lines.map((line, index) => (
              <div key={index} className="grid grid-cols-12 items-end gap-2">
                <div className="col-span-6 space-y-1">{index === 0 && <span className="text-xs text-muted-foreground">Product</span>}
                  <Select value={line.item_id} onValueChange={(value) => { const item = items.find((candidate) => candidate.id === value); onFormChange((previous) => ({ ...previous, lines: previous.lines.map((row, rowIndex) => rowIndex === index ? { ...row, item_id: value, unit_price: row.unit_price || String(item?.standard_cost || "") } : row) })); }}>
                    <SelectTrigger><SelectValue placeholder="Item" /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={item.id}>{item.item_code} — {item.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-1">{index === 0 && <span className="text-xs text-muted-foreground">Qty</span>}<Input type="number" min={0.01} step="any" value={line.quantity} onChange={(event) => onFormChange((previous) => ({ ...previous, lines: previous.lines.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: event.target.value } : row) }))} /></div>
                <div className="col-span-3 space-y-1">{index === 0 && <span className="text-xs text-muted-foreground">Unit price</span>}<Input type="number" min={0} step="any" value={line.unit_price} onChange={(event) => onFormChange((previous) => ({ ...previous, lines: previous.lines.map((row, rowIndex) => rowIndex === index ? { ...row, unit_price: event.target.value } : row) }))} /></div>
                <div className="col-span-1">{form.lines.length > 1 && <Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label={`Remove line ${index + 1}`} onClick={() => onFormChange((previous) => ({ ...previous, lines: previous.lines.filter((_, rowIndex) => rowIndex !== index) }))}><Trash2 className="h-4 w-4" /></Button>}</div>
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{KES(subtotal)}</span></div>
            <div className="flex justify-between"><span>{taxLoading ? "Calculating tax…" : "Tax"}</span><span>{KES(taxAmount)}</span></div>
            <div className="mt-1 flex justify-between font-semibold"><span>Total</span><span>{KES(totalAmount)}</span></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={saving || taxLoading || !taxReady || !customers.length || !items.length}>{saving ? "Creating…" : "Create & post invoice"}</Button>
        </DialogFooter>
        {(!customers.length || !items.length) && <p className="text-xs text-muted-foreground">Add customers (CRM) and products (Master Data) before creating invoices.</p>}
      </DialogContent>
    </Dialog>
  );
}
