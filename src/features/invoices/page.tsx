
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { canPerformSalesAction } from "@/lib/rbac";
import { type BackendCustomer, type BackendInvoice, type BackendMasterItem } from "@/lib/api-types";
import {
  normalizeMasterCustomer,
  normalizeMasterItem,
  v1Api,
  type MpesaPaymentRequest,
} from "@/lib/api-v1";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { KES, fmtDate } from "@/lib/format";
import { QuietNote } from "@/components/QuietNote";
import { notify, triggerEmailNotification } from "@/lib/notifications";
import { exportWorkbook } from "@/lib/excel";
import { trackEvent } from "@/lib/event-tracker";
import { Plus, FileDown } from "lucide-react";
import { exportVerificationCertificatePdf } from "@/lib/pdf";
import { invoiceSchema } from "@/lib/schemas/sales";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useDocument, useList } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { InvoicesRegister } from "@/features/invoices/components/InvoicesRegister";
import { InvoiceCreateDialog } from "@/features/invoices/components/InvoiceCreateDialog";
import { InvoiceDetailDialog, type InvoiceVerificationResult } from "@/features/invoices/components/InvoiceDetailDialog";



type InvoiceLineForm = { item_id: string; quantity: string; unit_price: string };

const today = () => new Date().toISOString().slice(0, 10);
const dueInDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const emptyLine = (): InvoiceLineForm => ({ item_id: "", quantity: "1", unit_price: "" });
const EMPTY_INVOICES: BackendInvoice[] = [];

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function mapInvoiceRow(row: Record<string, unknown>): BackendInvoice {
  const statusMap: Record<string, BackendInvoice["status"]> = {
    draft: "Draft",
    posted: "Sent",
    paid: "Paid",
    partial: "Sent",
    overdue: "Overdue",
    cancelled: "Cancelled",
  };
  const status = String(row.status || "draft").toLowerCase();
  return {
    id: String(row.invoice_no || row.id),
    internalId: String(row.id),
    date: String(row.invoice_date || "").slice(0, 10),
    due: String(row.due_date || row.invoice_date || "").slice(0, 10),
    customer: String(row.customer_name || ""),
    kraPin: String(row.customer_tax_id || row.tax_id || ""),
    etr: String(row.etims_ref || "—"),
    etimsStatus: String(row.etims_status || "not_submitted"),
    subtotal: Number(row.subtotal || 0),
    excise: 0,
    vat: Number(row.tax_amount || 0),
    total: Number(row.total_amount || 0),
    status: statusMap[status] || "Draft",
  };
}

export function InvoicesPage() {
  const { token, user } = useAuth();
  const canCreateInvoice = canPerformSalesAction(user, "sales.invoice.create");
  const canPostInvoice = canPerformSalesAction(user, "sales.invoice.post");
  const canCreateReceipt = canPerformSalesAction(user, "sales.receipt.create");
  const [q, setQ] = useUrlSearchParam("q", "");
  const [sort, setSort] = useUrlSearchParam("sort", "date");
  const [pageValue, setPageValue] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageValue) || 1);
  const setPage = (next: number) => setPageValue(String(Math.max(1, next)));
  const pageSize = 5;
  const [preview, setPreview] = useState<BackendInvoice | null>(null);
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaAmount, setMpesaAmount] = useState("");
  const [mpesaSubmitting, setMpesaSubmitting] = useState(false);
  const [mpesaRequest, setMpesaRequest] = useState<MpesaPaymentRequest | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifyHashInput, setVerifyHashInput] = useState("");
  const [verifyResult, setVerifyResult] = useState<InvoiceVerificationResult | null>(null);
  const invoiceSetupQuery = useList(
    queryKeys.invoices.createSetup(user?.id),
    async ({ signal }) => {
      const [customerRows, itemRows] = await Promise.all([
        v1Api.master.customers(token!, "", signal),
        v1Api.master.items(token!, 200, signal),
      ]);
      return {
        customers: customerRows.map(normalizeMasterCustomer) as BackendCustomer[],
        items: itemRows.map(normalizeMasterItem) as BackendMasterItem[],
      };
    },
    { enabled: Boolean(token) },
  );
  const customers = invoiceSetupQuery.data?.customers ?? [];
  const items = invoiceSetupQuery.data?.items ?? [];
  const cacheKey = `ayawin-invoices-cache:${user?.id || user?.email || "default"}`;
  const [form, setForm] = useState({
    customer_id: "",
    invoice_date: today(),
    due_date: dueInDays(30),
    lines: [emptyLine()] as InvoiceLineForm[],
  });
  const invoicesQuery = useList(
    queryKeys.invoices.list(user?.id ?? user?.email),
    async ({ signal }) => (await v1Api.sales.invoices(token!, 25, signal)).map(mapInvoiceRow),
    {
      enabled: Boolean(token),
      initialData: () => {
        if (typeof window === "undefined") return undefined;
        try {
          const cached = sessionStorage.getItem(cacheKey);
          if (!cached) return undefined;
          const parsed = JSON.parse(cached) as BackendInvoice[];
          return Array.isArray(parsed) ? parsed : undefined;
        } catch {
          sessionStorage.removeItem(cacheKey);
          return undefined;
        }
      },
      refetchInterval: 60_000,
      refetchIntervalInBackground: false,
    },
  );
  const rows = invoicesQuery.data ?? EMPTY_INVOICES;
  const createInvoiceAction = useAction({
    mutationFn: (body: Parameters<typeof v1Api.sales.createInvoice>[1]) =>
      v1Api.sales.createInvoice(token!, body),
    invalidate: [queryKeys.invoices.list(user?.id)],
  });
  const postInvoiceAction = useAction({
    mutationFn: (invoiceId: string) => v1Api.sales.postInvoice(token!, invoiceId),
    invalidate: [queryKeys.invoices.list(user?.id)],
  });
  const payInvoiceAction = useAction({
    mutationFn: (input: {
      invoiceId: string;
      amount: number;
      paymentDate?: string;
      referenceNo?: string;
      notes?: string;
    }) =>
      v1Api.sales.payInvoice(token!, input.invoiceId, {
        amount: input.amount,
        payment_date: input.paymentDate,
        reference_no: input.referenceNo,
        notes: input.notes,
      }),
    invalidate: [queryKeys.invoices.list(user?.id), queryKeys.receivables.snapshot()],
  });
  const mpesaRequestAction = useAction({
    mutationFn: (input: { invoiceId: string; phone: string; amount: number }) =>
      v1Api.integrations.createMpesaStkRequest(token!, input.invoiceId, {
        phone: input.phone,
        amount: input.amount,
        idempotency_key: crypto.randomUUID(),
      }),
    invalidate: [queryKeys.invoices.list(user?.id)],
  });
  const loading = invoicesQuery.isPending;
  const invoiceRows = invoicesQuery.data;
  const invoiceError = invoicesQuery.error;
  const refetchInvoices = invoicesQuery.refetch;
  const loadInvoices = useCallback(async () => {
    if (token) await refetchInvoices();
  }, [token, refetchInvoices]);
  const draftTaxLines = form.lines
    .filter((line) => line.item_id && Number(line.quantity) > 0)
    .map((line) => ({
      item_id: line.item_id,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_price || 0),
    }));
  const draftTaxQuery = useDocument(
    queryKeys.invoices.taxPreview(draftTaxLines, form.invoice_date),
    ({ signal }) => v1Api.sales.taxPreview(token!, draftTaxLines, form.invoice_date, signal),
    { enabled: Boolean(createOpen && token && draftTaxLines.length) },
  );
  const draftTaxPreview = draftTaxQuery.data ?? null;
  const draftTaxLoading = draftTaxQuery.isFetching;

  useEffect(() => {
    setMpesaRequest(null);
    setMpesaAmount(preview ? String(preview.total) : "");
  }, [preview]);

  const requestMpesaPayment = async () => {
    if (!token || !preview) return;
    const amount = Number(mpesaAmount);
    if (!mpesaPhone.trim() || !Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a Kenyan mobile number and a positive payment amount");
      return;
    }
    setMpesaSubmitting(true);
    try {
      const request = await mpesaRequestAction.mutateAsync({
        invoiceId: preview.internalId || preview.id,
        phone: mpesaPhone,
        amount,
      });
      setMpesaRequest(request);
      toast.success(
        request.configured
          ? "M-Pesa STK request queued"
          : "M-Pesa payment request saved; provider is not configured",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create M-Pesa request");
    } finally {
      setMpesaSubmitting(false);
    }
  };

  useEffect(() => {
    if (invoiceError) {
      toast.error(invoiceError instanceof Error ? invoiceError.message : "Unable to load invoices");
    }
  }, [invoiceError]);

  useEffect(() => {
    if (typeof window !== "undefined" && invoiceRows) {
      sessionStorage.setItem(cacheKey, JSON.stringify(invoiceRows));
    }
  }, [cacheKey, invoiceRows]);

  useEffect(() => {
    setVerifyHashInput("");
    setVerifyResult(null);
  }, [preview?.id]);

  const openCreate = async () => {
    if (!token) return;
    try {
      const setup = (await invoiceSetupQuery.refetch()).data;
      const cust = setup?.customers ?? [];
      const invoiceItems = setup?.items ?? [];
      setForm({
        customer_id: cust[0]?.id?.toString() || "",
        invoice_date: today(),
        due_date: dueInDays(30),
        lines: [
          {
            item_id: invoiceItems[0]?.id || "",
            quantity: "1",
            unit_price: String(invoiceItems[0]?.standard_cost || ""),
          },
        ],
      });
      setCreateOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load customers or products");
    }
  };

  const submitInvoice = async () => {
    if (!token) return;
    const lines = form.lines.map((l) => ({
      item_id: l.item_id,
      quantity: Number(l.quantity),
      unit_price: Number(l.unit_price),
    }));
    const validation = invoiceSchema.safeParse({
      customer_id: form.customer_id,
      invoice_date: form.invoice_date,
      due_date: form.due_date,
      lines,
    });
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message || "Check invoice details and try again.");
      return;
    }
    setSaving(true);
    try {
      const result = await createInvoiceAction.mutateAsync({
        customer_id: String(form.customer_id),
        invoice_date: form.invoice_date,
        due_date: form.due_date,
        lines,
      });
      toast.success("Invoice created and posted");
      if (result.gl_warning) toast.warning(result.gl_warning);
      setCreateOpen(false);
      setPage(1);
      setQ("");
      await loadInvoices();
      void trackEvent({
        action: "invoice_created",
        entityType: "invoice",
        entityId: "new",
        details: { customer_id: form.customer_id, lines: lines.length },
        scenario: "invoice",
        context: form,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create invoice");
    } finally {
      setSaving(false);
    }
  };

  const filtered = rows
    .filter(
      (i) =>
        i.id.toLowerCase().includes(q.toLowerCase()) ||
        i.customer.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "total") return b.total - a.total;
      if (sort === "status") return a.status.localeCompare(b.status);
      return b.date.localeCompare(a.date);
    });
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totals = useMemo(
    () => ({
      sent: rows.filter((i) => i.status === "Sent").reduce((s, i) => s + i.total, 0),
      paid: rows.filter((i) => i.status === "Paid").reduce((s, i) => s + i.total, 0),
      overdue: rows.filter((i) => i.status === "Overdue").reduce((s, i) => s + i.total, 0),
      excise: rows.reduce((s, i) => s + i.excise, 0),
    }),
    [rows],
  );

  const draftSubtotal = form.lines.reduce(
    (sum, line) => sum + Number(line.quantity || 0) * Number(line.unit_price || 0),
    0,
  );
  const draftPreview = draftTaxPreview || {
    subtotal: draftSubtotal,
    tax_amount: 0,
    total_amount: draftSubtotal,
  };

  const exportInvoices = () => {
    void trackEvent({
      action: "invoice_export_xlsx",
      entityType: "report",
      entityId: "invoices",
      details: { rows: filtered.length },
      scenario: "invoice",
      context: { q, sort, rows: filtered.length },
    });
    exportWorkbook("ayawin-stock-solution-invoices.xlsx", [
      {
        name: "Invoices",
        rows: filtered.map((i) => ({
          "Invoice #": i.id,
          "ETR / TIMS": i.etr,
          Customer: i.customer,
          "KRA PIN": i.kraPin,
          Date: fmtDate(i.date),
          Due: fmtDate(i.due),
          Excise: i.excise,
          VAT: i.vat,
          Total: i.total,
          Status: i.status,
        })),
      },
    ]);
  };

  return (
    <div>
      <PageHeader
        title="Invoicing & Billing"
        description="Posted invoices enter the eTIMS submission queue. They are not KRA-accepted until a certified provider confirms acceptance."
        actions={
          <>
            <Button variant="outline" onClick={exportInvoices}>
              <FileDown className="mr-2 h-4 w-4" />
              Export XLSX
            </Button>
            {canCreateInvoice && canPostInvoice && (
              <Button onClick={() => void openCreate()}>
                <Plus className="mr-2 h-4 w-4" />
                New Invoice
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "Sent / Awaiting", v: KES(totals.sent) },
          { l: "Paid (MTD)", v: KES(totals.paid) },
          { l: "Overdue", v: KES(totals.overdue), warn: true },
          { l: "Excise Duty (MTD)", v: KES(totals.excise) },
        ].map((k) => (
          <Card key={k.l}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.l}</div>
              <div className={`mt-1 text-2xl font-bold ${k.warn ? "text-destructive" : ""}`}>
                {k.v}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <QuietNote
        scenario="invoice"
        contextKey={`${q}-${sort}`}
        context={{ q, sort, invoices: paged, preview }}
        className="mb-4"
      />

      <Card>
        <CardContent className="p-4">
          <InvoicesRegister
            query={q}
            sort={sort}
            rows={rows}
            pageRows={paged}
            loading={loading}
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onQueryChange={(value) => { setQ(value); setPage(1); }}
            onSortChange={(value) => { setSort(value); setPage(1); }}
            onPageChange={setPage}
            onSelect={setPreview}
          />
        </CardContent>
      </Card>

      <InvoiceCreateDialog
        open={createOpen}
        form={form}
        customers={customers}
        items={items}
        subtotal={draftPreview.subtotal}
        taxAmount={draftPreview.tax_amount}
        totalAmount={draftPreview.total_amount}
        taxLoading={draftTaxLoading}
        taxReady={Boolean(draftTaxPreview)}
        saving={saving}
        onOpenChange={setCreateOpen}
        onFormChange={setForm}
        onSubmit={() => void submitInvoice()}
      />

      <InvoiceDetailDialog
        invoice={preview}
        canPostInvoice={canPostInvoice}
        canCreateReceipt={canCreateReceipt}
        verifyHashInput={verifyHashInput}
        verifyResult={verifyResult}
        mpesaPhone={mpesaPhone}
        mpesaAmount={mpesaAmount}
        mpesaSubmitting={mpesaSubmitting}
        mpesaRequest={mpesaRequest}
        onOpenChange={(open) => { if (!open) setPreview(null); }}
        onVerifyHashChange={setVerifyHashInput}
        onVerify={() => {
          if (!token || !preview) return;
          void v1Api.sales.verifyInvoice(token, preview.id, verifyHashInput.trim() || undefined).then((result) => {
            const url = `${window.location.origin}/api/v1/sales/invoices/${encodeURIComponent(preview.id)}/verify?hash=${encodeURIComponent(result.verification_hash)}`;
            setVerifyResult({ hash: result.verification_hash, valid: result.valid, url });
            notify(typeof result.valid === "boolean" ? `Verification ${result.valid ? "passed" : "failed"}` : "Reference hash loaded", preview.id);
          }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not verify document"));
        }}
        onCopyHash={() => {
          if (!preview || !verifyResult) return;
          void navigator.clipboard.writeText(verifyResult.hash).then(() => notify("Server hash copied", preview.id)).catch(() => toast.error("Could not copy hash"));
        }}
        onOpenVerification={() => { if (verifyResult) window.open(verifyResult.url, "_blank", "noopener,noreferrer"); }}
        onDownloadCertificate={() => {
          if (!preview || !verifyResult) return;
          const validationStatus = typeof verifyResult.valid === "boolean" ? (verifyResult.valid ? "valid" : "invalid") : "reference-only";
          exportVerificationCertificatePdf(`verification-${preview.id}.pdf`, { invoiceNo: preview.id, serverHash: verifyResult.hash, verificationUrl: verifyResult.url, validationStatus, generatedAt: new Date().toISOString(), verifiedBy: "Current signed-in user" });
          notify("Verification certificate downloaded", preview.id);
        }}
        onPhoneChange={setMpesaPhone}
        onAmountChange={setMpesaAmount}
        onRequestMpesa={() => void requestMpesaPayment()}
        onPrint={() => window.print()}
        onPost={() => {
          if (!token || !preview) return;
          void postInvoiceAction.mutateAsync(preview.internalId || preview.id).then(async () => { toast.success(`Invoice ${preview.id} posted to the ledger`); await loadInvoices(); setPreview(null); }).catch((error) => toast.error(error instanceof Error ? error.message : "Invoice could not be posted"));
        }}
        onDownloadPdf={() => {
          if (!token || !preview) return;
          void v1Api.sales.downloadInvoicePdf(token, preview.id).then((blob) => { downloadBlob(`invoice-${preview.id}.pdf`, blob); notify(`Invoice ${preview.id} downloaded`, "PDF saved"); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not generate PDF"));
        }}
        onEmail={() => {
          if (!preview) return;
          notify(`Invoice ${preview.id} queued for email`, "An export trigger has been recorded.");
          void trackEvent({ action: "invoice_email_requested", entityType: "invoice", entityId: preview.id, details: { customer: preview.customer, etr: preview.etr }, scenario: "invoice", context: { customer: preview.customer, due: preview.due, total: preview.total } });
          if (token) void triggerEmailNotification(token, { recipient: preview.customer, subject: `Invoice ${preview.id}`, message: `Please find attached invoice ${preview.id}.` });
        }}
        onMarkPaid={() => {
          if (!token || !preview) return;
          void payInvoiceAction.mutateAsync({ invoiceId: preview.internalId || preview.id, amount: preview.total, paymentDate: new Date().toISOString().slice(0, 10), referenceNo: preview.etr || undefined, notes: "Paid in full from invoice screen" }).then(async () => { notify(`Payment posted for ${preview.id}`, "Invoice marked as paid"); await loadInvoices(); setPreview(null); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not post payment"));
        }}
        onDownloadReceipt={() => {
          if (!token || !preview) return;
          void v1Api.sales.downloadReceiptPdf(token, preview.id).then((blob) => { downloadBlob(`receipt-${preview.id}.pdf`, blob); notify(`Receipt for ${preview.id} downloaded`, "PDF saved"); }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not generate receipt PDF"));
        }}
        onExport={exportInvoices}
      />

    </div>
  );
}
