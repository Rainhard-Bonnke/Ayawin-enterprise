
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { v1Api, type BankAccountRecord, type BankReconciliationRecord } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cashBankAccountSchema, type CashBankAccountFormValues } from "./schemas";
import { CashBookPanel } from "./components/CashBookPanel";
import { useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { BankReconciliationPage } from "@/features/bank-reconciliation/page";
import { PettyCashReplenishmentPanel } from "./components/PettyCashReplenishmentPanel";



const formatMoney = (value: number, currency = "KES") =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export function CashBankPage() {
  const [tab] = useValidatedUrlSearchParam("tab", ["accounts", "reconciliation"], "accounts");
  return tab === "reconciliation" ? <BankReconciliationPage /> : <CashBankOverviewPage />;
}

function CashBankOverviewPage() {
  const { token } = useAuth();
  const [cashBookAccountId, setCashBookAccountId] = useState("all");
  const [cashBookStart, setCashBookStart] = useState(() => {
    const date = new Date();
    date.setDate(1);
    return date.toISOString().slice(0, 10);
  });
  const [cashBookEnd, setCashBookEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const registerQuery = useList(
    queryKeys.finance.bankReconciliations(),
    async ({ signal }) => {
      const [accounts, reconciliations] = await Promise.all([
        v1Api.finance.bankAccounts(token!, signal),
        v1Api.finance.bankReconciliations(token!, signal),
      ]);
      return { accounts, reconciliations } as const;
    },
    { enabled: Boolean(token) },
  );

  const accountForm = useForm<CashBankAccountFormValues>({
    resolver: zodResolver(cashBankAccountSchema),
    defaultValues: { account_code: "1110", account_name: "Main operating account", currency_code: "KES", is_active: true, is_postable: true },
  });

  const createAccountAction = useAction({
    mutationFn: (body: Parameters<typeof v1Api.finance.createBankAccount>[1]) =>
      v1Api.finance.createBankAccount(token!, body),
    invalidate: [queryKeys.finance.bankReconciliations()],
  });

  const accounts = (registerQuery.data?.accounts ?? EMPTY_ARRAY) as BankAccountRecord[];
  const reconciliations = (registerQuery.data?.reconciliations ??
    EMPTY_ARRAY) as BankReconciliationRecord[];
  const cashBookFilters = {
    start_date: cashBookStart,
    end_date: cashBookEnd,
    account_id: cashBookAccountId === "all" ? undefined : cashBookAccountId,
  };
  const cashBookQuery = useList(
    queryKeys.finance.cashBook(cashBookFilters),
    async ({ signal }) => v1Api.finance.cashBook(token!, cashBookFilters, signal),
    {
      enabled: Boolean(token && cashBookStart && cashBookEnd && cashBookStart <= cashBookEnd),
    },
  );
  const cashBookLines = cashBookQuery.data?.lines ?? EMPTY_ARRAY;
  const cashBookAccounts = cashBookQuery.data?.accounts ?? EMPTY_ARRAY;
  const selectedCashBookAccount = cashBookAccounts.find(
    (account) => account.id === cashBookAccountId,
  );

  const summaries = accounts.map((account) => {
    const accountReconciliations = reconciliations.filter(
      (row) => row.bank_account_id === account.id,
    );
    const latest = [...accountReconciliations].sort(
      (a, b) => new Date(b.statement_end).getTime() - new Date(a.statement_end).getTime(),
    )[0];
    const openCount = accountReconciliations.filter((row) => row.status === "draft").length;

    return {
      ...account,
      latest,
      openCount,
      statementCount: accountReconciliations.length,
    };
  });

  const totalStatements = reconciliations.length;
  const openStatements = reconciliations.filter((row) => row.status === "draft").length;

  const handleCreateAccount = async (values: CashBankAccountFormValues) => {
    if (!token) return;

    try {
      await createAccountAction.mutateAsync(values);
      accountForm.reset();
      toast.success("Cash or bank account created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create the cash or bank account.");
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Cash & Bank"
        description="Monitor cash and bank accounts, recent statements, and reconciliation health across the finance ledger."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{accounts.length}</div>
            <div className="text-sm text-muted-foreground">
              Active bank and cash ledger accounts
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Statements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalStatements}</div>
            <div className="text-sm text-muted-foreground">
              Imported across all bank and cash accounts
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Open reconciliations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{openStatements}</div>
            <div className="text-sm text-muted-foreground">
              Draft matching sessions awaiting review
            </div>
          </CardContent>
        </Card>
      </div>

      <PettyCashReplenishmentPanel />

      <Card>
        <CardHeader>
          <CardTitle>Add cash or bank account</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={accountForm.handleSubmit(handleCreateAccount)} className="grid gap-4 md:grid-cols-5">
            <div className="space-y-1">
              <Label htmlFor="account-code">Account code</Label>
              <Input
                id="account-code"
                {...accountForm.register("account_code")}
                aria-invalid={Boolean(accountForm.formState.errors.account_code)}
                placeholder="1110"
              />
              {accountForm.formState.errors.account_code && <p role="alert" className="text-xs text-destructive">{accountForm.formState.errors.account_code.message}</p>}
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="account-name">Account name</Label>
              <Input
                id="account-name"
                {...accountForm.register("account_name")}
                aria-invalid={Boolean(accountForm.formState.errors.account_name)}
                placeholder="Main operating account"
              />
              {accountForm.formState.errors.account_name && <p role="alert" className="text-xs text-destructive">{accountForm.formState.errors.account_name.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="currency-code">Currency</Label>
              <Input
                id="currency-code"
                {...accountForm.register("currency_code")}
                aria-invalid={Boolean(accountForm.formState.errors.currency_code)}
                placeholder="KES"
                maxLength={3}
              />
              {accountForm.formState.errors.currency_code && <p role="alert" className="text-xs text-destructive">{accountForm.formState.errors.currency_code.message}</p>}
            </div>
            <div className="space-y-1 flex items-end gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  {...accountForm.register("is_active")}
                />
                Active
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  {...accountForm.register("is_postable")}
                />
                Postable
              </label>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={createAccountAction.isPending} className="w-full">
                {createAccountAction.isPending ? "Saving…" : "Save account"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <CashBookPanel
        startDate={cashBookStart}
        endDate={cashBookEnd}
        accountId={cashBookAccountId}
        accounts={cashBookAccounts}
        lines={cashBookLines}
        loading={cashBookQuery.isPending}
        error={cashBookQuery.error}
        selectedAccount={selectedCashBookAccount ?? null}
        onStartDateChange={setCashBookStart}
        onEndDateChange={setCashBookEnd}
        onAccountChange={setCashBookAccountId}
      />

      <Card>
        <CardHeader>
          <CardTitle>Bank and cash account register</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Latest statement</TableHead>
                <TableHead>Matched lines</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summaries.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>
                    <div className="font-medium">{account.account_name}</div>
                    <div className="text-xs text-muted-foreground">{account.account_code}</div>
                  </TableCell>
                  <TableCell>{account.currency_code}</TableCell>
                  <TableCell>
                    {account.latest ? (
                      <div>
                        <div className="font-medium">{account.latest.statement_reference}</div>
                        <div className="text-xs text-muted-foreground">
                          {account.latest.statement_end.slice(0, 10)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">No statement</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {account.latest
                      ? `${account.latest.matched_count}/${account.latest.line_count}`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <span
                      className={[
                        "inline-flex rounded-full px-2 py-1 text-xs font-medium",
                        account.openCount > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800",
                      ].join(" ")}
                    >
                      {account.openCount > 0 ? `${account.openCount} open` : "Balanced"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
              {!summaries.length && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No bank or cash accounts are configured for this company yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent reconciliation activity</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Statement</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Opening</TableHead>
                <TableHead>Closing</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...reconciliations]
                .sort(
                  (a, b) =>
                    new Date(b.statement_end).getTime() - new Date(a.statement_end).getTime(),
                )
                .slice(0, 8)
                .map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="font-medium">{row.account_name}</div>
                      <div className="text-xs text-muted-foreground">{row.account_code}</div>
                    </TableCell>
                    <TableCell>{row.statement_reference}</TableCell>
                    <TableCell>
                      {row.statement_start.slice(0, 10)} to {row.statement_end.slice(0, 10)}
                    </TableCell>
                    <TableCell>
                      {formatMoney(row.opening_balance, row.currency_code || "KES")}
                    </TableCell>
                    <TableCell>
                      {formatMoney(row.closing_balance, row.currency_code || "KES")}
                    </TableCell>
                    <TableCell>
                      <span
                        className={[
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium",
                          row.status === "draft"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800",
                        ].join(" ")}
                      >
                        {row.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              {!reconciliations.length && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No reconciliation sessions have been imported yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
