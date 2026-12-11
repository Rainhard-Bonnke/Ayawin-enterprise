import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/StatusBadge";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";
import { useAuth } from "@/lib/auth";
import { usePermission } from "@/lib/permissions";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { v1Api } from "@/lib/api-v1";
import { KES } from "@/lib/format";

type ReceivableInvoice = Record<string, unknown> & {
  id: string;
  invoice_no: string;
  customer_name: string;
  outstanding: number;
};

type LedgerAccount = Record<string, unknown> & {
  id: string;
  account_code: string;
  account_name: string;
  account_type: string;
};

export function BadDebtWriteoffPanel() {
  const { token } = useAuth();
  const canCreate = usePermission("sales.create");
  const [invoiceId, setInvoiceId] = useState("");
  const [expenseAccountId, setExpenseAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const query = useList(
    queryKeys.sales.badDebtWriteoffs(),
    async ({ signal }) => {
      const [requests, receivables, accounts] = await Promise.all([
        v1Api.sales.badDebtWriteoffs(token!, signal),
        v1Api.sales.receivablesAging(token!, signal),
        v1Api.master.chartOfAccounts(token!, signal),
      ]);
      return { requests, invoices: receivables.rows, accounts };
    },
    { enabled: Boolean(token) },
  );
  const requests = Array.isArray(query.data?.requests) ? query.data.requests : EMPTY_ARRAY;
  const invoices = (Array.isArray(query.data?.invoices) ? query.data.invoices : EMPTY_ARRAY) as ReceivableInvoice[];
  const rawAccounts = Array.isArray(query.data?.accounts) ? query.data.accounts : EMPTY_ARRAY;
  const expenseAccounts = useMemo(
    () => (rawAccounts as LedgerAccount[])
      .filter((account) => account.account_type === "expense" && account.is_active === true && account.is_postable === true)
      .sort((a, b) => a.account_code.localeCompare(b.account_code)),
    [rawAccounts],
  );
  const accountsReceivable = useMemo(
    () => (rawAccounts as LedgerAccount[])
      .find((account) => account.account_code === "1200" && account.account_type === "asset"
        && account.is_active === true && account.is_postable === true),
    [rawAccounts],
  );
  const selectedInvoice = invoices.find((invoice) => invoice.id === invoiceId);
  const createAction = useAction({
    mutationFn: (body: Record<string, unknown>) => v1Api.sales.createBadDebtWriteoff(token!, body),
    invalidate: [queryKeys.sales.badDebtWriteoffs()],
  });

  useEffect(() => {
    if (query.error) toast.error(query.error instanceof Error ? query.error.message : "Unable to load write-off data");
  }, [query.error]);

  useEffect(() => {
    if (!expenseAccounts.some((account) => account.id === expenseAccountId)) {
      setExpenseAccountId(expenseAccounts[0]?.id || "");
    }
  }, [expenseAccounts, expenseAccountId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || !selectedInvoice || !accountsReceivable) return;
    try {
      await createAction.mutateAsync({
        invoice_id: selectedInvoice.id,
        debit_account_id: expenseAccountId,
        credit_account_id: accountsReceivable.id,
        amount: Number(amount),
        reference_no: referenceNo,
        description,
      });
      setInvoiceId("");
      setAmount("");
      setReferenceNo("");
      setDescription("");
      toast.success("Bad-debt write-off submitted for approval.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit bad-debt write-off.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bad-debt write-offs</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {canCreate && (
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="writeoff-invoice">Open invoice</Label>
              <select id="writeoff-invoice" className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={invoiceId} onChange={(event) => {
                  setInvoiceId(event.target.value);
                  const invoice = invoices.find((row) => row.id === event.target.value);
                  setAmount(invoice ? String(invoice.outstanding) : "");
                }}>
                <option value="">Select an invoice</option>
                {invoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_no} · {invoice.customer_name} · {KES(Number(invoice.outstanding))}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="writeoff-account">Bad-debt expense account</Label>
              <select id="writeoff-account" className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={expenseAccountId} onChange={(event) => setExpenseAccountId(event.target.value)}>
                {expenseAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.account_code} · {account.account_name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="writeoff-amount">Amount</Label>
              <Input id="writeoff-amount" type="number" min="0.01" step="0.01" value={amount}
                onChange={(event) => setAmount(event.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="writeoff-reference">Reference</Label>
              <Input id="writeoff-reference" value={referenceNo} onChange={(event) => setReferenceNo(event.target.value)} />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="writeoff-description">Reason</Label>
              <Input id="writeoff-description" value={description} onChange={(event) => setDescription(event.target.value)} required maxLength={1000} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={createAction.isPending || !invoiceId || !expenseAccountId || !accountsReceivable}>
                {createAction.isPending ? "Submitting…" : "Submit for approval"}
              </Button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left">
              <th className="p-2">Invoice</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2">Approval</th>
            </tr></thead>
            <tbody>
              {requests.map((request) => {
                const history = Array.isArray(request.approval_history)
                  ? request.approval_history as Array<Record<string, unknown>>
                  : [];
                return (
                  <tr key={String(request.id)} className="border-b align-top">
                    <td className="p-2">
                      <div>{String(request.invoice_no || "—")}</div>
                      <div className="text-xs text-muted-foreground">{String(request.description)}</div>
                    </td>
                    <td className="p-2">{KES(Number(request.amount))}</td>
                    <td className="p-2"><StatusBadge status={String(request.status)} /></td>
                    <td className="p-2">
                      {history.map((approval, index) => (
                        <details key={`${String(approval.id)}-${index}`}>
                          <summary className="cursor-pointer text-primary">Approval timeline</summary>
                          <p className="my-1 text-xs">{String(approval.status)}</p>
                          <ApprovalTimeline actions={approval.actions} />
                        </details>
                      ))}
                    </td>
                  </tr>
                );
              })}
              {!requests.length && !query.isPending && (
                <tr><td className="p-4 text-center text-muted-foreground" colSpan={4}>No bad-debt write-offs submitted.</td></tr>
              )}
              {query.isPending && (
                <tr><td className="p-4 text-center text-muted-foreground" colSpan={4}>Loading write-offs…</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
