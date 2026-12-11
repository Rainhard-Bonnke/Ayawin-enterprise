import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { usePermission } from "@/lib/permissions";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { v1Api } from "@/lib/api-v1";
import { KES } from "@/lib/format";

type LedgerAccount = Record<string, unknown> & {
  id: string;
  account_code: string;
  account_name: string;
};

export function PettyCashReplenishmentPanel() {
  const { token } = useAuth();
  const canCreate = usePermission("finance.create");
  const [pettyCashAccountId, setPettyCashAccountId] = useState("");
  const [sourceAccountId, setSourceAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const query = useList(
    queryKeys.finance.pettyCashReplenishments(),
    async ({ signal }) => {
      const [requests, accounts] = await Promise.all([
        v1Api.finance.pettyCashReplenishments(token!, signal),
        v1Api.master.chartOfAccounts(token!, signal),
      ]);
      return { requests, accounts };
    },
    { enabled: Boolean(token) },
  );
  const requests = Array.isArray(query.data?.requests) ? query.data.requests : EMPTY_ARRAY;
  const rawAccounts = Array.isArray(query.data?.accounts) ? query.data.accounts : EMPTY_ARRAY;
  const assetAccounts = useMemo(
    () => (rawAccounts as LedgerAccount[])
      .filter((account) => account.account_type === "asset" && account.account_code.startsWith("11")
        && account.is_active === true && account.is_postable === true)
      .sort((a, b) => a.account_code.localeCompare(b.account_code)),
    [rawAccounts],
  );
  const createAction = useAction({
    mutationFn: (body: Record<string, unknown>) => v1Api.finance.createPettyCashReplenishment(token!, body),
    invalidate: [queryKeys.finance.pettyCashReplenishments()],
  });

  useEffect(() => {
    if (query.error) toast.error(query.error instanceof Error ? query.error.message : "Unable to load petty-cash requests");
  }, [query.error]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    try {
      await createAction.mutateAsync({
        petty_cash_account_id: pettyCashAccountId,
        source_account_id: sourceAccountId,
        amount: Number(amount),
        reference_no: referenceNo,
        description,
      });
      setPettyCashAccountId("");
      setSourceAccountId("");
      setAmount("");
      setReferenceNo("");
      setDescription("");
      toast.success("Petty-cash replenishment submitted for approval.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit petty-cash replenishment.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Petty-cash replenishments</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {canCreate && (
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="petty-cash-fund">Petty-cash fund account</Label>
              <select id="petty-cash-fund" className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={pettyCashAccountId} onChange={(event) => setPettyCashAccountId(event.target.value)} required>
                <option value="">Select a fund account</option>
                {assetAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.account_code} · {account.account_name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="petty-cash-source">Source cash or bank account</Label>
              <select id="petty-cash-source" className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={sourceAccountId} onChange={(event) => setSourceAccountId(event.target.value)} required>
                <option value="">Select a source account</option>
                {assetAccounts.filter((account) => account.id !== pettyCashAccountId).map((account) => (
                  <option key={account.id} value={account.id}>{account.account_code} · {account.account_name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="petty-cash-amount">Amount</Label>
              <Input id="petty-cash-amount" type="number" min="0.01" step="0.01" value={amount}
                onChange={(event) => setAmount(event.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="petty-cash-reference">Reference</Label>
              <Input id="petty-cash-reference" value={referenceNo} onChange={(event) => setReferenceNo(event.target.value)} />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="petty-cash-description">Purpose</Label>
              <Input id="petty-cash-description" value={description} onChange={(event) => setDescription(event.target.value)} required maxLength={1000} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={createAction.isPending || !pettyCashAccountId || !sourceAccountId
                || pettyCashAccountId === sourceAccountId}>
                {createAction.isPending ? "Submitting…" : "Submit for approval"}
              </Button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left">
              <th className="p-2">Purpose</th><th className="p-2">Accounts</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2">Approval</th>
            </tr></thead>
            <tbody>
              {requests.map((request) => {
                const history = Array.isArray(request.approval_history)
                  ? request.approval_history as Array<Record<string, unknown>>
                  : [];
                return (
                  <tr key={String(request.id)} className="border-b align-top">
                    <td className="p-2">
                      <div>{String(request.description)}</div>
                      <div className="text-xs text-muted-foreground">{String(request.reference_no || "—")}</div>
                    </td>
                    <td className="p-2 text-xs">
                      <div>{String(request.debit_account_code)} · {String(request.debit_account_name)}</div>
                      <div>{String(request.credit_account_code)} · {String(request.credit_account_name)}</div>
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
                <tr><td className="p-4 text-center text-muted-foreground" colSpan={5}>No petty-cash replenishments submitted.</td></tr>
              )}
              {query.isPending && (
                <tr><td className="p-4 text-center text-muted-foreground" colSpan={5}>Loading petty-cash requests…</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
