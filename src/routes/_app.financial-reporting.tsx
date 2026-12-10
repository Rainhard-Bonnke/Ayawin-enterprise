import { createFileRoute } from "@tanstack/react-router";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download } from "lucide-react";
import { exportWorkbook } from "@/lib/excel";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { fetchFinanceWorkspaceV1, v1Api } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useList } from "@/lib/queryHooks";
import { FinancialCloseReadiness } from "@/features/financial-reporting/components/FinancialCloseReadiness";

export const Route = createFileRoute("/_app/financial-reporting")({
  component: FinancialReportingPage,
  head: () => ({ meta: [{ title: "Financial Reporting — Ayawin Stock Solution" }] }),
});

const KES = (value: number) =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function FinancialReportingPage() {
  const { token, user } = useAuth();
  const [periodId, setPeriodId] = useUrlSearchParam("period", "");
  const [accountFilter, setAccountFilter] = useUrlSearchParam("accountType", "all");

  const financeQuery = useList(
    queryKeys.finance.reports("workspace", { userId: user?.id, periodId }),
    ({ signal }) => fetchFinanceWorkspaceV1(token!, periodId || undefined, signal),
    { enabled: Boolean(token) },
  );

  const finance = financeQuery.data ?? {
    periods: [],
    trialBalance: { lines: [], totals: { period_debit: 0, period_credit: 0 } },
    balanceSheet: [],
    profitLoss: { lines: [], net_profit: 0 },
    cashFlow: {
      operating: 0,
      investing: 0,
      financing: 0,
      net_movement: 0,
      opening_cash: 0,
      closing_cash: 0,
      reconciliation_variance: 0,
      lines: [],
    },
  };

  const orderedPeriods = [...finance.periods].sort((a, b) =>
    String(a.start_date || "").localeCompare(String(b.start_date || "")),
  );
  const selectedPeriod =
    orderedPeriods.find((period) => period.id === periodId) ??
    orderedPeriods.find((period) => period.status === "open") ??
    orderedPeriods.at(-1);
  const selectedIndex = selectedPeriod
    ? orderedPeriods.findIndex((period) => period.id === selectedPeriod.id)
    : -1;
  const comparisonPeriod = selectedIndex > 0 ? orderedPeriods[selectedIndex - 1] : undefined;
  const comparisonQuery = useList(
    queryKeys.finance.reports("comparative-workspace", { userId: user?.id, periodId: comparisonPeriod?.id }),
    ({ signal }) => fetchFinanceWorkspaceV1(token!, comparisonPeriod!.id, signal),
    { enabled: Boolean(token && comparisonPeriod) },
  );
  const vatReturnsQuery = useList(
    queryKeys.accounting.taxReturns(user?.id),
    ({ signal }) => v1Api.tax.returns(token!, signal),
    { enabled: Boolean(token && selectedPeriod) },
  );
  const closeChecklistQuery = useList(
    queryKeys.accounting.closeChecklist(selectedPeriod?.id || "none"),
    ({ signal }) => v1Api.finance.fiscalPeriodCloseChecklist(token!, selectedPeriod!.id, signal),
    { enabled: Boolean(token && selectedPeriod) },
  );
  const periodVatReturn = (vatReturnsQuery.data ?? []).find(
    (vatReturn) => String(vatReturn.period_id) === selectedPeriod?.id,
  ) ?? null;

  const income = finance.profitLoss.lines
    .filter((row) => row.account_type === "income")
    .reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const operatingCosts = finance.profitLoss.lines
    .filter((row) => row.account_type === "expense")
    .reduce((sum, row) => sum + Math.abs(Number(row.amount || 0)), 0);
  const netProfit = income - operatingCosts;
  const profitLossRows = finance.profitLoss.lines.filter(
    (row) => accountFilter === "all" || row.account_type === accountFilter,
  );
  const comparisonIncome = (comparisonQuery.data?.profitLoss.lines ?? [])
    .filter((row) => row.account_type === "income")
    .reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const comparisonCosts = (comparisonQuery.data?.profitLoss.lines ?? [])
    .filter((row) => row.account_type === "expense")
    .reduce((sum, row) => sum + Math.abs(Number(row.amount || 0)), 0);
  const cashPosition = finance.cashFlow.closing_cash || Math.max(0, netProfit);

  const summaryCards = [
    { label: "Revenue", value: income },
    { label: "Operating costs", value: operatingCosts },
    { label: "Net profit", value: netProfit },
    { label: "Cash position", value: cashPosition },
  ];

  const trialBalance = finance.trialBalance.lines.map((row) => ({
    account: row.account_name || row.account_code || "Unnamed account",
    debit:
      Number(row.period_debit || row.balance || 0) > 0
        ? Number(row.period_debit || row.balance || 0)
        : 0,
    credit:
      Number(row.period_credit || row.balance || 0) > 0
        ? Number(row.period_credit || row.balance || 0)
        : 0,
  }));

  const balanceSheet = [
    {
      item: "Assets",
      amount: finance.balanceSheet
        .filter((row) => row.account_type === "asset")
        .reduce((sum, row) => sum + Math.abs(Number(row.balance || 0)), 0),
    },
    {
      item: "Liabilities",
      amount: finance.balanceSheet
        .filter((row) => row.account_type === "liability")
        .reduce((sum, row) => sum + Math.abs(Number(row.balance || 0)), 0),
    },
    {
      item: "Equity",
      amount: finance.balanceSheet
        .filter((row) => row.account_type === "equity")
        .reduce((sum, row) => sum + Math.abs(Number(row.balance || 0)), 0),
    },
  ];

  const cashFlow = finance.cashFlow.lines.length
    ? finance.cashFlow.lines.map((row) => ({
        item:
          row.activity === "operating"
            ? "Operating cash flow"
            : row.activity === "investing"
              ? "Investing cash flow"
              : row.activity === "financing"
                ? "Financing cash flow"
                : row.activity,
        amount: Number(row.amount || 0),
      }))
    : [
        { item: "Operating cash flow", amount: finance.cashFlow.operating },
        { item: "Investing cash flow", amount: finance.cashFlow.investing },
        { item: "Financing cash flow", amount: finance.cashFlow.financing },
      ];

  const periodLabel = selectedPeriod
    ? selectedPeriod.name || selectedPeriod.code || "Current period"
    : "Current period";
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Financial Reporting"
        description={`Review the key financial statements, management metrics, and close-pack readiness for ${periodLabel}.`}
        actions={
          <Button variant="outline" disabled={financeQuery.isPending} onClick={() => void exportWorkbook("financial-reporting.xlsx", [
            { name: "Profit and Loss", rows: finance.profitLoss.lines as unknown as Record<string, unknown>[] },
            { name: "Trial Balance", rows: finance.trialBalance.lines as unknown as Record<string, unknown>[] },
            { name: "Balance Sheet", rows: finance.balanceSheet as unknown as Record<string, unknown>[] },
            { name: "Cash Flow", rows: finance.cashFlow.lines as unknown as Record<string, unknown>[] },
          ])}><Download className="mr-2 h-4 w-4" />Export statements</Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Select value={selectedPeriod?.id ?? "none"} onValueChange={(value) => setPeriodId(value === "none" ? "" : value)}>
          <SelectTrigger aria-label="Financial reporting period"><SelectValue placeholder="Select period" /></SelectTrigger>
          <SelectContent>{orderedPeriods.map((period) => <SelectItem key={period.id} value={period.id}>{period.name} ({period.status})</SelectItem>)}</SelectContent>
        </Select>
        <Select value={accountFilter} onValueChange={setAccountFilter}>
          <SelectTrigger aria-label="Filter profit and loss accounts"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All account types</SelectItem><SelectItem value="income">Income</SelectItem><SelectItem value="expense">Expense</SelectItem></SelectContent>
        </Select>
      </div>
      {financeQuery.isPending && <p role="status" className="text-sm text-muted-foreground">Loading financial statements…</p>}
      {financeQuery.isError && <div role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm">Unable to load financial reporting data. {financeQuery.error.message}</div>}

      <div className="grid gap-4 md:grid-cols-4">
        {summaryCards.map((item) => (
          <Card key={item.label}>
            <CardHeader>
              <CardTitle>{item.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{KES(item.value)}</div>
              <div className="text-sm text-muted-foreground">{comparisonPeriod ? `Previous: ${KES(item.label === "Revenue" ? comparisonIncome : item.label === "Operating costs" ? comparisonCosts : item.label === "Net profit" ? comparisonIncome - comparisonCosts : finance.cashFlow.opening_cash)}` : "No earlier period available"}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card data-testid="profit-loss-detail">
        <CardHeader><CardTitle>Profit and loss detail</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Account</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <TableBody>
              {profitLossRows.length ? profitLossRows.map((row) => (
                <TableRow key={`${row.account_code}-${row.account_type}`}>
                  <TableCell><a className="underline-offset-4 hover:underline" href={`/accounting?tab=ledger&q=${encodeURIComponent(String(row.account_code || ""))}`}>{row.account_name || row.account_code || "Unnamed account"}</a></TableCell>
                  <TableCell>{row.account_type}</TableCell>
                  <TableCell className="text-right">{KES(Number(row.amount || 0))}</TableCell>
                </TableRow>
              )) : <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">No profit and loss lines for this filter.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {comparisonPeriod && <p className="text-sm text-muted-foreground">Comparative period: {comparisonPeriod.name}. Select a different fiscal period above to compare its results with the immediately preceding period.</p>}

      <Card>
        <CardHeader>
          <CardTitle>Trial balance snapshot</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead className="text-right">Debit</TableHead>
                <TableHead className="text-right">Credit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trialBalance.map((row) => (
                <TableRow key={row.account}>
                  <TableCell className="font-medium">{row.account}</TableCell>
                  <TableCell className="text-right">{row.debit ? KES(row.debit) : "—"}</TableCell>
                  <TableCell className="text-right">{row.credit ? KES(row.credit) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Balance sheet</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Section</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {balanceSheet.map((row) => (
                  <TableRow key={row.item}>
                    <TableCell>{row.item}</TableCell>
                    <TableCell className="text-right">{KES(row.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cash flow</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cashFlow.map((row) => (
                  <TableRow key={row.item}>
                    <TableCell>{row.item}</TableCell>
                    <TableCell className="text-right">{KES(row.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <FinancialCloseReadiness
        checklist={closeChecklistQuery.data ?? null}
        checklistLoading={closeChecklistQuery.isPending}
        checklistError={closeChecklistQuery.error instanceof Error ? closeChecklistQuery.error.message : null}
        vatReturn={periodVatReturn}
        vatLoading={vatReturnsQuery.isPending}
        vatError={vatReturnsQuery.error instanceof Error ? vatReturnsQuery.error.message : null}
      />
    </div>
  );
}
