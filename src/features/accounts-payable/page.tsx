import { useMemo, useState } from "react";
import { AlertCircle, ArrowUpRight, FilePlus2, RefreshCw, WalletCards } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { KES } from "@/lib/format";
import {
  type BackendSupplier,
  type BackendGoodsReceipt,
  type BackendGoodsReceiptDetail,
  type SupplierBill,
} from "@/lib/api-types";
import { v1Api } from "@/lib/api-v1";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  supplierBillSchema,
  supplierPaymentSchema,
  type SupplierBillFormValues,
  type SupplierPaymentFormValues,
} from "@/lib/schemas/payables";
import { SupplierPaymentForm } from "@/features/accounts-payable/components/SupplierPaymentForm";
import {
  SupplierBillForm,
  type BillLine,
} from "@/features/accounts-payable/components/SupplierBillForm";
import { SupplierPaymentsTable } from "@/features/accounts-payable/components/SupplierPaymentsTable";
import { useUpdateSupplierResidency } from "@/features/accounts-payable/hooks/useUpdateSupplierResidency";

export function AccountsPayablePage() {
  const { token, user } = useAuth();
  const canCreate = hasPermission(user, "finance.ap.create");
  const canApprove = hasPermission(user, "finance.ap.approve");
  const withholdingCategoriesQuery = useList(
    queryKeys.tax.withholdingCategories(),
    ({ signal }) => v1Api.tax.withholdingCategories(token!, signal),
    { enabled: Boolean(token) },
  );
  const withholdingCategories = (withholdingCategoriesQuery.data ?? []).filter(
    (category) => category.status === "approved",
  );
  const saveBillAction = useAction({
    mutationFn: (body: Record<string, unknown>) =>
      v1Api.procurement.createSupplierBill(token!, body),
    invalidate: [queryKeys.payables.snapshot()],
  });
  const postBillAction = useAction({
    mutationFn: (billId: string) => v1Api.procurement.postSupplierBill(token!, billId),
    invalidate: [queryKeys.payables.snapshot(), queryKeys.accounting.snapshot()],
  });
  const savePaymentAction = useAction({
    mutationFn: (body: Record<string, unknown>) =>
      v1Api.procurement.createSupplierPayment(token!, body),
    invalidate: [queryKeys.payables.snapshot()],
  });
  const postPaymentAction = useAction({
    mutationFn: (paymentId: string) => v1Api.procurement.postSupplierPayment(token!, paymentId),
    invalidate: [queryKeys.payables.snapshot(), queryKeys.accounting.snapshot()],
  });
  const updateSupplierResidencyAction = useUpdateSupplierResidency(token);
  const payablesQuery = useList(
    queryKeys.payables.snapshot(),
    async ({ signal }) => {
      const [billRows, supplierRows, accountRows, paymentRows, receiptRows] = await Promise.all([
        v1Api.procurement.supplierBills(token!, signal),
        v1Api.master.vendors(token!, signal),
        v1Api.master.chartOfAccounts(token!, signal),
        v1Api.procurement.supplierPayments(token!, signal),
        v1Api.procurement.goodsReceipts(token!, signal),
      ]);
      return {
        bills: billRows as SupplierBill[],
        payments: paymentRows,
        suppliers: supplierRows.map((row): BackendSupplier => ({
          id: row.id,
          name: row.name,
          kra_pin: row.tax_id || "",
          contact: row.contact_name,
          email: row.email,
          phone: row.phone,
          payment_terms: null,
          credit_limit: Number(row.credit_limit || 0),
          balance: 0,
          tax_residency: row.tax_residency,
        })),
        receipts: receiptRows.map((row): BackendGoodsReceipt => ({
          id: String(row.id),
          grn_number: String(row.grn_number || row.id),
          po_number: row.po_number ? String(row.po_number) : "",
          receipt_date: row.received_date ? String(row.received_date).slice(0, 10) : "",
          status: String(row.status || ""),
          notes: row.notes ? String(row.notes) : null,
          vendor_id: row.vendor_id ? String(row.vendor_id) : "",
          vendor_name: row.vendor_name ? String(row.vendor_name) : "",
          purchase_order_id: row.purchase_order_id ? String(row.purchase_order_id) : "",
        })),
        accounts: accountRows.filter(
          (account) =>
            account.is_postable && ["expense", "asset"].includes(String(account.account_type)),
        ),
      };
    },
    { enabled: Boolean(token) },
  );
  const bills = payablesQuery.data?.bills ?? EMPTY_ARRAY;
  const [billSearch, setBillSearch] = useUrlSearchParam("billSearch", "");
  const [billStatus, setBillStatus] = useUrlSearchParam("billStatus", "all");
  const payments = payablesQuery.data?.payments ?? [];
  const suppliers = payablesQuery.data?.suppliers ?? [];
  const receipts = payablesQuery.data?.receipts ?? [];
  const [receiptDetail, setReceiptDetail] = useState<BackendGoodsReceiptDetail | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const accounts = payablesQuery.data?.accounts ?? [];
  const loading = payablesQuery.isPending || payablesQuery.isFetching;
  const visibleBills = bills.filter((bill) => {
    const query = billSearch.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      [bill.bill_no, bill.supplier_invoice_no, bill.vendor_name].some((value) =>
        String(value ?? "")
          .toLocaleLowerCase()
          .includes(query),
      );
    return matchesSearch && (billStatus === "all" || bill.status === billStatus);
  });
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [vendorId, setVendorId] = useState("");
  const [billReceiptId, setBillReceiptId] = useState("");
  const [paymentVendorId, setPaymentVendorId] = useState("");
  const [supplierResidency, setSupplierResidency] = useState<"resident" | "non_resident">(
    "resident",
  );
  const [residencyEvidence, setResidencyEvidence] = useState("");
  const [residencySaving, setResidencySaving] = useState(false);
  const [bankAccountId, setBankAccountId] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentAllocations, setPaymentAllocations] = useState<Record<string, number>>({});
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [billDate, setBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<BillLine[]>([
    { description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" },
  ]);
  const billForm = useForm<SupplierBillFormValues>({
    resolver: zodResolver(supplierBillSchema),
    defaultValues: {
      vendor_id: "",
      supplier_invoice_no: "",
      bill_date: new Date().toISOString().slice(0, 10),
      due_date: new Date().toISOString().slice(0, 10),
      lines: [{ description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" }],
    },
  });
  const billLineFields = useFieldArray({ control: billForm.control, name: "lines" });
  const paymentForm = useForm<SupplierPaymentFormValues>({
    resolver: zodResolver(supplierPaymentSchema),
    defaultValues: {
      vendor_id: "",
      bank_account_id: "",
      payment_method: "bank",
      payment_date: new Date().toISOString().slice(0, 10),
      reference_no: "",
      allocations: [],
    },
  });

  const load = async () => {
    await payablesQuery.refetch();
  };

  const saveSupplierResidency = async () => {
    if (!token || !paymentVendorId || !residencyEvidence.trim()) return;
    setResidencySaving(true);
    try {
      await updateSupplierResidencyAction.mutateAsync({
        vendorId: paymentVendorId,
        tax_residency: supplierResidency,
        evidence_reference: residencyEvidence.trim(),
      });
      toast.success("Supplier tax residency recorded with evidence");
      setResidencyEvidence("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save supplier residency");
    } finally {
      setResidencySaving(false);
    }
  };

  const totals = useMemo(
    () =>
      bills.reduce(
        (sum, bill) => ({
          outstanding:
            sum.outstanding +
            (["posted", "partial", "overdue"].includes(bill.status)
              ? Number(bill.balance_due || 0)
              : 0),
          overdue:
            sum.overdue + (Number(bill.days_overdue || 0) > 0 ? Number(bill.balance_due || 0) : 0),
          dueSoon:
            sum.dueSoon +
            (Number(bill.days_overdue || 0) === 0 &&
            bill.status !== "paid" &&
            bill.status !== "draft"
              ? Number(bill.balance_due || 0)
              : 0),
        }),
        { outstanding: 0, overdue: 0, dueSoon: 0 },
      ),
    [bills],
  );

  const setLine = (index: number, patch: Partial<BillLine>) => {
    const updated = lines.map((line, i) => (i === index ? { ...line, ...patch } : line));
    setLines(updated);
    billForm.setValue("lines", updated, { shouldDirty: true, shouldValidate: true });
  };
  const addLine = () => {
    const line = { description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" };
    setLines((current) => [...current, line]);
    billLineFields.append(line);
  };

  const selectReceipt = async (receiptId: string) => {
    setBillReceiptId(receiptId);
    setReceiptDetail(null);
    if (!receiptId || !token) {
      const empty = [{ description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" }];
      setLines(empty);
      billForm.setValue("lines", empty, { shouldDirty: true, shouldValidate: true });
      return;
    }
    setReceiptLoading(true);
    try {
      const detail = (await v1Api.procurement.goodsReceipt(
        token,
        receiptId,
      )) as unknown as BackendGoodsReceiptDetail;
      const inventoryAccount = accounts.find((account) => String(account.account_code) === "1300");
      const fallbackAccount =
        inventoryAccount || accounts.find((account) => account.account_type === "asset");
      if (!fallbackAccount)
        throw new Error("Add an active inventory asset account before matching a stock bill");
      const openLines = detail.lines.filter((line) => Number(line.unbilled_quantity) > 0.00005);
      setReceiptDetail(detail);
      setVendorId(detail.vendor_id);
      billForm.setValue("vendor_id", detail.vendor_id, { shouldDirty: true, shouldValidate: true });
      const matchedLines = openLines.map((line) => ({
        description: `${line.item_code} · ${line.item_name}`,
        quantity: Number(line.unbilled_quantity),
        unit_price: Number(line.unit_price),
        tax_rate: 0,
        account_id: String(fallbackAccount.id),
        goods_receipt_line_id: line.goods_receipt_line_id,
      }));
      setLines(matchedLines);
      billForm.setValue("lines", matchedLines, { shouldDirty: true, shouldValidate: true });
      if (!openLines.length) toast.info("Every line on this receipt has already been billed");
    } catch (error) {
      setBillReceiptId("");
      setReceiptDetail(null);
      toast.error(error instanceof Error ? error.message : "Unable to load receipt lines");
    } finally {
      setReceiptLoading(false);
    }
  };

  const submitBill = async (values: SupplierBillFormValues) => {
    if (!token) return;
    setSaving(true);
    try {
      await saveBillAction.mutateAsync({
        vendor_id: values.vendor_id,
        supplier_invoice_no: values.supplier_invoice_no,
        bill_date: values.bill_date,
        due_date: values.due_date,
        ...(receiptDetail
          ? {
              purchase_order_id: receiptDetail.purchase_order_id,
              goods_receipt_id: receiptDetail.id,
            }
          : {}),
        lines: values.lines,
      });
      toast.success("Supplier bill saved as draft");
      setShowForm(false);
      setSupplierInvoiceNo("");
      setBillReceiptId("");
      setReceiptDetail(null);
      setLines([{ description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" }]);
      billForm.reset({
        vendor_id: "",
        supplier_invoice_no: "",
        bill_date: values.bill_date,
        due_date: values.due_date,
        lines: [{ description: "", quantity: 1, unit_price: 0, tax_rate: 0, account_id: "" }],
      });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save supplier bill");
    } finally {
      setSaving(false);
    }
  };

  const postBill = async (bill: SupplierBill) => {
    if (!token) return;
    try {
      await postBillAction.mutateAsync(bill.id);
      toast.success(`Bill ${bill.bill_no} posted to the General Ledger`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to post supplier bill");
    }
  };

  const supplierBills = bills.filter(
    (bill) =>
      bill.vendor_id === paymentVendorId &&
      ["posted", "partial", "overdue"].includes(bill.status) &&
      Number(bill.balance_due) > 0,
  );
  const paymentAmount = Object.values(paymentAllocations).reduce(
    (sum, amount) => sum + Number(amount || 0),
    0,
  );

  const savePayment = async (values: SupplierPaymentFormValues) => {
    if (!token) return;
    setSaving(true);
    try {
      const draft = await savePaymentAction.mutateAsync({
        vendor_id: values.vendor_id,
        bank_account_id: values.bank_account_id,
        payment_date: values.payment_date,
        payment_method: values.payment_method,
        reference_no: values.reference_no,
        allocations: values.allocations,
      });
      toast.success(`Payment draft ${draft.payment_no} submitted for approval. Posting unlocks after approval.`);
      setShowPaymentForm(false);
      setPaymentAllocations({});
      setPaymentReference("");
      paymentForm.reset({
        vendor_id: values.vendor_id,
        bank_account_id: values.bank_account_id,
        payment_method: values.payment_method,
        payment_date: values.payment_date,
        reference_no: "",
        allocations: [],
      });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create supplier payment");
    } finally {
      setSaving(false);
    }
  };

  const postPayment = async (payment: Record<string, unknown>) => {
    if (!token) return;
    try {
      await postPaymentAction.mutateAsync(String(payment.id));
      toast.success(`Payment ${String(payment.payment_no)} posted to the General Ledger`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to post supplier payment");
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Accounts payable"
        description="Supplier invoices, due dates, balances and posting to the General Ledger."
        actions={
          <>
            <Button variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            {canCreate && (
              <Button onClick={() => setShowForm((value) => !value)}>
                <FilePlus2 className="mr-2 h-4 w-4" />
                New supplier bill
              </Button>
            )}
            {canCreate && (
              <Button variant="outline" onClick={() => setShowPaymentForm((value) => !value)}>
                <WalletCards className="mr-2 h-4 w-4" />
                Record payment
              </Button>
            )}
          </>
        }
      />
      {payablesQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {payablesQuery.error.message}{" "}
          <Button variant="ghost" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Outstanding", totals.outstanding, "All unpaid supplier invoices"],
          ["Overdue", totals.overdue, "Past due date"],
          [
            "Open bills",
            bills.filter((bill) => !["paid", "cancelled", "draft"].includes(bill.status)).length,
            "Posted and part-paid",
          ],
        ].map(([label, value, hint]) => (
          <Card
            key={String(label)}
            className="rounded-2xl border-border/70 bg-background/70 shadow-sm"
          >
            <CardContent className="p-5">
              <div className="text-sm text-muted-foreground">{label}</div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">
                {label === "Open bills" ? value : KES(Number(value))}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <SupplierPaymentForm
        open={showPaymentForm && canCreate}
        form={paymentForm}
        suppliers={suppliers}
        accounts={accounts}
        supplierBills={supplierBills}
        paymentAmount={paymentAmount}
        paymentVendorId={paymentVendorId}
        setPaymentVendorId={setPaymentVendorId}
        paymentAllocations={paymentAllocations}
        setPaymentAllocations={setPaymentAllocations}
        bankAccountId={bankAccountId}
        setBankAccountId={setBankAccountId}
        paymentDate={paymentDate}
        setPaymentDate={setPaymentDate}
        paymentReference={paymentReference}
        setPaymentReference={setPaymentReference}
        supplierResidency={supplierResidency}
        canEditResidency={hasPermission(user, "tax.edit")}
        setSupplierResidency={setSupplierResidency}
        residencyEvidence={residencyEvidence}
        setResidencyEvidence={setResidencyEvidence}
        residencySaving={residencySaving}
        saveSupplierResidency={saveSupplierResidency}
        saving={saving}
        onClose={() => setShowPaymentForm(false)}
        onSubmit={savePayment}
      />
      {showForm && canCreate && (
        <SupplierBillForm
          form={billForm}
          suppliers={suppliers}
          receipts={receipts}
          accounts={accounts}
          withholdingCategories={withholdingCategories}
          receiptDetail={receiptDetail}
          receiptLoading={receiptLoading}
          vendorId={vendorId}
          setVendorId={setVendorId}
          billReceiptId={billReceiptId}
          supplierInvoiceNo={supplierInvoiceNo}
          setSupplierInvoiceNo={setSupplierInvoiceNo}
          billDate={billDate}
          setBillDate={setBillDate}
          dueDate={dueDate}
          setDueDate={setDueDate}
          lines={lines}
          onSelectReceipt={(receiptId) => {
            void selectReceipt(receiptId);
          }}
          onSetLine={setLine}
          onAddLine={addLine}
          saving={saving}
          onClose={() => setShowForm(false)}
          onSubmit={submitBill}
        />
      )}
      <Card className="rounded-2xl border-border/70 bg-background/70 shadow-sm">
        <CardContent className="p-0">
          {totals.overdue > 0 && (
            <div className="m-4 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              <AlertCircle className="h-4 w-4" />
              Overdue supplier balances need follow-up.
            </div>
          )}
          <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:flex-row">
            <Input
              aria-label="Search supplier bills"
              placeholder="Search bill, supplier invoice or supplier"
              value={billSearch}
              onChange={(event) => setBillSearch(event.target.value)}
              className="sm:max-w-sm"
            />
            <select
              aria-label="Filter supplier bills by status"
              value={billStatus}
              onChange={(event) => setBillStatus(event.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
              <option value="partial">Partial</option>
              <option value="overdue">Overdue</option>
              <option value="paid">Paid</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill / supplier ref</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Invoice date</TableHead>
                  <TableHead>Due date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleBills.map((bill) => (
                  <TableRow key={bill.id}>
                    <TableCell>
                      <div className="font-medium">{bill.bill_no}</div>
                      <div className="text-xs text-muted-foreground">
                        {bill.supplier_invoice_no}
                      </div>
                      {bill.grn_number && (
                        <div className="text-xs text-muted-foreground">
                          Matched to {bill.grn_number}
                          {bill.po_number ? ` · PO ${bill.po_number}` : ""}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{bill.vendor_name}</TableCell>
                    <TableCell>{String(bill.bill_date).slice(0, 10)}</TableCell>
                    <TableCell>
                      <div>{String(bill.due_date).slice(0, 10)}</div>
                      {Number(bill.days_overdue) > 0 && (
                        <div className="text-xs text-destructive">
                          {bill.days_overdue} days overdue
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={bill.display_status || bill.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {KES(Number(bill.total_amount))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {KES(Number(bill.balance_due))}
                    </TableCell>
                    <TableCell className="text-right">
                      {bill.status === "draft" && canApprove ? (
                        <Button size="sm" variant="outline" onClick={() => void postBill(bill)}>
                          Post <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {bill.journal_id ? "Posted to GL" : "—"}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && visibleBills.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                      {bills.length === 0
                        ? "No supplier bills recorded. Create a bill to start tracking payables."
                        : "No supplier bills match these filters."}
                    </TableCell>
                  </TableRow>
                )}
                {loading && (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                      Loading supplier bills…
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      <SupplierPaymentsTable
        payments={payments}
        loading={loading}
        canApprove={canApprove}
        onPost={(payment) => void postPayment(payment as (typeof payments)[number])}
      />{" "}
    </div>
  );
}
