import { FileDown, Mail, Printer, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BackendInvoice } from "@/lib/api-types";
import type { MpesaPaymentRequest } from "@/lib/api-v1";
import { KES, fmtDate } from "@/lib/format";

export type InvoiceVerificationResult = { hash: string; valid?: boolean; url: string };

type InvoiceDetailDialogProps = {
  invoice: BackendInvoice | null;
  canPostInvoice: boolean;
  canCreateReceipt: boolean;
  verifyHashInput: string;
  verifyResult: InvoiceVerificationResult | null;
  mpesaPhone: string;
  mpesaAmount: string;
  mpesaSubmitting: boolean;
  mpesaRequest: MpesaPaymentRequest | null;
  onOpenChange: (open: boolean) => void;
  onVerifyHashChange: (value: string) => void;
  onVerify: () => void;
  onCopyHash: () => void;
  onOpenVerification: () => void;
  onDownloadCertificate: () => void;
  onPhoneChange: (value: string) => void;
  onAmountChange: (value: string) => void;
  onRequestMpesa: () => void;
  onPrint: () => void;
  onPost: () => void;
  onDownloadPdf: () => void;
  onEmail: () => void;
  onMarkPaid: () => void;
  onDownloadReceipt: () => void;
  onExport: () => void;
};

const activeRequestStates = ["pending", "processing", "awaiting_callback", "callback_received"];

export function InvoiceDetailDialog({
  invoice, canPostInvoice, canCreateReceipt, verifyHashInput, verifyResult, mpesaPhone,
  mpesaAmount, mpesaSubmitting, mpesaRequest, onOpenChange, onVerifyHashChange, onVerify,
  onCopyHash, onOpenVerification, onDownloadCertificate, onPhoneChange, onAmountChange,
  onRequestMpesa, onPrint, onPost, onDownloadPdf, onEmail, onMarkPaid, onDownloadReceipt,
  onExport,
}: InvoiceDetailDialogProps) {
  return (
    <Dialog open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {invoice && <>
          <DialogHeader><DialogTitle>Tax Invoice — {invoice.id}</DialogTitle></DialogHeader>
          {invoice.etimsStatus !== "accepted" && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
              Fiscalisation pending — eTIMS fiscal data is not final until acceptance.
            </div>
          )}
          <div className="printable rounded-md border border-border bg-white p-6 text-sm text-foreground">
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div><div className="text-xl font-bold">Ayawin Stock Solution</div><div className="text-xs text-muted-foreground">Nairobi, Kenya</div></div>
              <div className="text-right"><div className="text-lg font-bold">TAX INVOICE</div><div className="font-mono text-xs">{invoice.id}</div><div className="text-xs text-muted-foreground">ETR: {invoice.etr}</div></div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div><div className="text-muted-foreground">Bill To</div><div className="font-semibold">{invoice.customer}</div><div className="text-muted-foreground">KRA PIN: {invoice.kraPin || "—"}</div></div>
              <div className="text-right"><div><span className="text-muted-foreground">Invoice Date:</span> {fmtDate(invoice.date)}</div><div><span className="text-muted-foreground">Due Date:</span> {fmtDate(invoice.due)}</div></div>
            </div>
            <div className="mt-4 ml-auto w-64 space-y-1 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>{KES(invoice.subtotal)}</span></div>
              <div className="flex justify-between"><span>Excise Duty</span><span>{KES(invoice.excise)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{KES(invoice.vat)}</span></div>
              <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-bold"><span>Total</span><span>{KES(invoice.total)}</span></div>
            </div>
          </div>

          <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
            <div className="mb-2 font-medium">Document verification</div>
            <div className="flex flex-wrap items-center gap-2">
              <Input value={verifyHashInput} onChange={(event) => onVerifyHashChange(event.target.value)} placeholder="Paste verification hash (optional)" className="max-w-xl" />
              <Button variant="outline" onClick={onVerify}>Verify Document</Button>
            </div>
            {verifyResult && <div className="mt-2 space-y-1">
              <div className="break-all font-mono">Server hash: {verifyResult.hash}</div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={onCopyHash}>Copy server hash</Button>
                <Button variant="outline" size="sm" onClick={onOpenVerification}>Open verification URL</Button>
                <Button variant="outline" size="sm" onClick={onDownloadCertificate}>Download verification certificate</Button>
              </div>
              {typeof verifyResult.valid === "boolean" && <div className={verifyResult.valid ? "text-emerald-700" : "text-destructive"}>Result: {verifyResult.valid ? "Valid document hash" : "Hash mismatch"}</div>}
            </div>}
          </div>

          {invoice.status !== "Draft" && invoice.status !== "Paid" && invoice.status !== "Cancelled" && <section className="mb-4 border-t border-border pt-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Smartphone className="h-4 w-4" /> Request M-Pesa payment</div>
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
              <div className="space-y-1.5"><Label htmlFor="mpesa-phone">Customer mobile number</Label><Input id="mpesa-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712345678" value={mpesaPhone} onChange={(event) => onPhoneChange(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="mpesa-amount">Amount (KES)</Label><Input id="mpesa-amount" type="number" min="1" step="1" inputMode="numeric" value={mpesaAmount} onChange={(event) => onAmountChange(event.target.value)} /></div>
              <Button variant="outline" onClick={onRequestMpesa} disabled={mpesaSubmitting || Boolean(mpesaRequest && activeRequestStates.includes(mpesaRequest.status))}><Smartphone className="mr-2 h-4 w-4" />{mpesaSubmitting ? "Saving…" : "Send STK request"}</Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">An invoice is paid only after the provider verifies the M-Pesa transaction and a receipt is posted.</p>
            {mpesaRequest && <div className="mt-2 text-xs text-muted-foreground" role="status">Request {mpesaRequest.id}: {mpesaRequest.status.replaceAll("_", " ")}.{mpesaRequest.message ? ` ${mpesaRequest.message}` : ""}</div>}
          </section>}

          <DialogFooter>
            <Button variant="outline" onClick={onPrint}><Printer className="mr-2 h-4 w-4" />Print</Button>
            {canPostInvoice && invoice.status === "Draft" && <Button onClick={onPost}>Post invoice</Button>}
            {invoice.status !== "Draft" && <Button variant="outline" onClick={onDownloadPdf}><FileDown className="mr-2 h-4 w-4" />Download PDF</Button>}
            <Button variant="outline" onClick={onEmail}><Mail className="mr-2 h-4 w-4" />Email to customer</Button>
            {canCreateReceipt && invoice.status !== "Draft" && invoice.status !== "Paid" && invoice.status !== "Cancelled" && <Button variant="outline" onClick={onMarkPaid}>Mark Paid</Button>}
            {invoice.status === "Paid" && <Button variant="outline" onClick={onDownloadReceipt}><FileDown className="mr-2 h-4 w-4" />Download Receipt</Button>}
            <Button onClick={onExport}><FileDown className="mr-2 h-4 w-4" />Download XLSX</Button>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  );
}
