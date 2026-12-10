import type { BackendGoodsReceipt, BackendGoodsReceiptDetail, BackendSupplier } from "@/lib/api-types";
import { KES } from "@/lib/format";
import type { SupplierBillFormValues } from "@/lib/schemas/payables";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type BillLine = {
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  account_id: string;
  goods_receipt_line_id?: string;
  withholding_category_id?: string;
};

type SupplierBillFormProps = {
  form: UseFormReturn<SupplierBillFormValues>;
  suppliers: BackendSupplier[];
  receipts: BackendGoodsReceipt[];
  accounts: Record<string, unknown>[];
  withholdingCategories: Record<string, unknown>[];
  receiptDetail: BackendGoodsReceiptDetail | null;
  receiptLoading: boolean;
  vendorId: string;
  setVendorId: (value: string) => void;
  billReceiptId: string;
  supplierInvoiceNo: string;
  setSupplierInvoiceNo: (value: string) => void;
  billDate: string;
  setBillDate: (value: string) => void;
  dueDate: string;
  setDueDate: (value: string) => void;
  lines: BillLine[];
  onSelectReceipt: (receiptId: string) => void;
  onSetLine: (index: number, patch: Partial<BillLine>) => void;
  onAddLine: () => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: SupplierBillFormValues) => void;
};

export function SupplierBillForm({
  form,
  suppliers,
  receipts,
  accounts,
  withholdingCategories,
  receiptDetail,
  receiptLoading,
  vendorId,
  setVendorId,
  billReceiptId,
  supplierInvoiceNo,
  setSupplierInvoiceNo,
  billDate,
  setBillDate,
  dueDate,
  setDueDate,
  lines,
  onSelectReceipt,
  onSetLine,
  onAddLine,
  saving,
  onClose,
  onSubmit,
}: SupplierBillFormProps) {
  return (
    <Card className="rounded-2xl border-primary/20 shadow-sm">
      <CardContent className="p-5">
        <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">Record supplier invoice</h2>
              <p className="text-sm text-muted-foreground">
                Save the source invoice, then post it after checking amounts and accounts.
              </p>
            </div>
            <Button type="button" variant="ghost" onClick={onClose}>Close</Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="ap-bill-supplier">Supplier</Label>
              <select
                id="ap-bill-supplier"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={vendorId}
                disabled={Boolean(receiptDetail)}
                onChange={(event) => {
                  setVendorId(event.target.value);
                  form.setValue("vendor_id", event.target.value, { shouldDirty: true, shouldValidate: true });
                  if (billReceiptId) onSelectReceipt("");
                }}
              >
                <option value="">Choose supplier</option>
                {suppliers.map((supplier) => <option key={String(supplier.id)} value={supplier.id}>{supplier.name}</option>)}
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-4">
              <Label>Match received stock (optional)</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={billReceiptId}
                onChange={(event) => onSelectReceipt(event.target.value)}
                disabled={receiptLoading || !vendorId}
              >
                <option value="">General expense or service bill</option>
                {receipts.filter((receipt) => receipt.status === "posted" && receipt.vendor_id === vendorId)
                  .map((receipt) => <option key={receipt.id} value={receipt.id}>{receipt.grn_number} · PO {receipt.po_number} · {receipt.receipt_date}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">
                Select the posted GRN for stock purchases. Received quantities and approved prices are loaded for matching; enter the VAT rate shown on the supplier invoice for accountant review.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-bill-invoice-number">Supplier invoice number</Label>
              <Input id="ap-bill-invoice-number" required value={supplierInvoiceNo} onChange={(event) => {
                setSupplierInvoiceNo(event.target.value);
                form.setValue("supplier_invoice_no", event.target.value, { shouldDirty: true, shouldValidate: true });
              }} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-bill-date">Invoice date</Label>
              <Input id="ap-bill-date" required type="date" value={billDate} onChange={(event) => {
                setBillDate(event.target.value);
                form.setValue("bill_date", event.target.value, { shouldDirty: true, shouldValidate: true });
              }} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-bill-due-date">Due date</Label>
              <Input id="ap-bill-due-date" required type="date" min={billDate} value={dueDate} onChange={(event) => {
                setDueDate(event.target.value);
                form.setValue("due_date", event.target.value, { shouldDirty: true, shouldValidate: true });
              }} />
            </div>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => (
              <div key={index} className="grid gap-3 rounded-xl border border-border/70 p-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="space-y-1 lg:col-span-2">
                  <Label>Description{line.goods_receipt_line_id ? " · received item" : ""}</Label>
                  <Input required value={line.description} readOnly={Boolean(line.goods_receipt_line_id)} onChange={(event) => onSetLine(index, { description: event.target.value })} />
                  {form.formState.errors.lines?.[index]?.description?.message && <p role="alert" className="text-xs text-destructive">{form.formState.errors.lines[index]?.description?.message}</p>}
                </div>
                <div className="space-y-1">
                  <Label>Quantity</Label>
                  <Input required min="0.0001" max={line.goods_receipt_line_id ? receiptDetail?.lines.find((source) => source.goods_receipt_line_id === line.goods_receipt_line_id)?.unbilled_quantity : undefined} type="number" step="any" value={line.quantity} onChange={(event) => onSetLine(index, { quantity: Number(event.target.value) })} />
                  {form.formState.errors.lines?.[index]?.quantity?.message && <p role="alert" className="text-xs text-destructive">{form.formState.errors.lines[index]?.quantity?.message}</p>}
                </div>
                <div className="space-y-1">
                  <Label>Unit price (KES)</Label>
                  <Input required min="0" type="number" step="0.01" value={line.unit_price} readOnly={Boolean(line.goods_receipt_line_id)} onChange={(event) => onSetLine(index, { unit_price: Number(event.target.value) })} />
                  {form.formState.errors.lines?.[index]?.unit_price?.message && <p role="alert" className="text-xs text-destructive">{form.formState.errors.lines[index]?.unit_price?.message}</p>}
                </div>
                <div className="space-y-1">
                  <Label>VAT rate %</Label>
                  <Input min="0" max="100" type="number" step="0.01" value={line.tax_rate} onChange={(event) => onSetLine(index, { tax_rate: Number(event.target.value) })} />
                  {form.formState.errors.lines?.[index]?.tax_rate?.message && <p role="alert" className="text-xs text-destructive">{form.formState.errors.lines[index]?.tax_rate?.message}</p>}
                </div>
                <div className="space-y-1">
                  <Label>Withholding</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-2 text-xs" value={line.withholding_category_id || ""} onChange={(event) => onSetLine(index, { withholding_category_id: event.target.value || undefined })}>
                    <option value="">No withholding</option>
                    {withholdingCategories.map((category) => <option key={String(category.id)} value={String(category.id)}>{String(category.code)} · {String(category.rate)}% · {String(category.residency)}</option>)}
                  </select>
                </div>
                {!line.goods_receipt_line_id && (
                  <div className="space-y-1">
                    <Label>Expense or asset</Label>
                    <select required className="h-10 w-full rounded-md border border-input bg-background px-2 text-xs" value={line.account_id} onChange={(event) => onSetLine(index, { account_id: event.target.value })}>
                      <option value="">Choose account</option>
                      {accounts.map((account) => <option key={String(account.id)} value={String(account.id)}>{String(account.account_code)} · {String(account.account_name)}</option>)}
                    </select>
                    {form.formState.errors.lines?.[index]?.account_id?.message && <p role="alert" className="text-xs text-destructive">{form.formState.errors.lines[index]?.account_id?.message}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={onAddLine} disabled={Boolean(receiptDetail) || receiptLoading}>Add bill line</Button>
            <div className="text-right text-sm">Gross total <span className="ml-2 font-semibold">{KES(lines.reduce((total, line) => total + line.quantity * line.unit_price * (1 + line.tax_rate / 100), 0))}</span></div>
            <Button type="submit" disabled={saving || receiptLoading || (Boolean(billReceiptId) && (!receiptDetail || !lines.length))}>{saving ? "Saving…" : "Save draft bill"}</Button>
          </div>
          {form.formState.errors.vendor_id?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.vendor_id.message}</p>}
          {form.formState.errors.supplier_invoice_no?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.supplier_invoice_no.message}</p>}
          {form.formState.errors.bill_date?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.bill_date.message}</p>}
          {form.formState.errors.due_date?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.due_date.message}</p>}
          {form.formState.errors.lines?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.lines.message}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
