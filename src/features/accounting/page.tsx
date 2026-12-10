import { PageHeader } from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuietNote } from "@/components/QuietNote";
import { exportWorkbook } from "@/lib/excel";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { exportElementAsPdf } from "@/lib/pdf";
import { useAuth } from "@/lib/auth";
import {
  fetchAccountingSnapshotV1,
  fetchFinanceWorkspaceV1,
  v1Api,
  type AccountingJournalRow,
} from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useDocument, useList } from "@/lib/queryHooks";
import { toast } from "sonner";
import { useUrlSearchParam, useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { TrialBalanceTable } from "./components/TrialBalanceTable";
import { BalanceSheetTable } from "./components/BalanceSheetTable";
import { CashFlowForecastCard } from "./components/CashFlowForecastCard";
import { PeriodCloseChecklistCard } from "./components/PeriodCloseChecklistCard";
import { VatReturnsPanel } from "./components/VatReturnsPanel";
import { GeneralLedgerPanel } from "./components/GeneralLedgerPanel";
import { AgingPanel } from "./components/AgingPanel";
import { FiscalYearSetupPanel } from "./components/FiscalYearSetupPanel";
import { AccountingExportActions } from "./components/AccountingExportActions";
import { AccountingSummaryCards } from "./components/AccountingSummaryCards";
import { ProfitLossChart } from "./components/ProfitLossChart";
import { FiscalPeriodControls } from "./components/FiscalPeriodControls";



const pnl: Array<{ month: string; revenue: number; expenses: number }> = [];

const aging: Array<{ bucket: string; ar: number; ap: number }> = [];

const defaultJournal: AccountingJournalRow[] = [];
const ACCOUNTING_TAB_VALUES = ["pnl", "aging", "vat", "ledger", "trial-balance", "balance-sheet"] as const;

export function Accounting() {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useValidatedUrlSearchParam("tab", ACCOUNTING_TAB_VALUES, "pnl");
  const [q, setQ] = useUrlSearchParam("q");
  const [sort, setSort] = useUrlSearchParam("sort", "date");
  const [pageText, setPageText] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageText) || 1);
  const setPage = (next: number) => setPageText(String(next));
  const [periodId, setPeriodId] = useState("");
  const [closing, setClosing] = useState(false);
  const [closeReason, setCloseReason] = useState("");
  const [yearLabel, setYearLabel] = useState(new Date().getFullYear().toString());
  const [yearStart, setYearStart] = useState(new Date().toISOString().slice(0, 10));
  const [yearEnd, setYearEnd] = useState(
    new Date(Date.now() + 31536000000).toISOString().slice(0, 10),
  );
  const [yearCreating, setYearCreating] = useState(false);
  const pageSize = 5;

  const snapshotQuery = useList(
    queryKeys.accounting.snapshot(user?.id),
    ({ signal }) => fetchAccountingSnapshotV1(token!, signal),
    { enabled: Boolean(token) },
  );
  const financeQuery = useList(
    queryKeys.accounting.workspace(user?.id, periodId),
    ({ signal }) => fetchFinanceWorkspaceV1(token!, periodId || undefined, signal),
    { enabled: Boolean(token) },
  );
  const finance = financeQuery.data ?? null;
  const liveJournal = snapshotQuery.data?.journalRows ?? null;
  const livePnl = snapshotQuery.data?.pnl ?? null;
  const vatReturnsQuery = useList(
    queryKeys.accounting.taxReturns(user?.id),
    ({ signal }) => v1Api.tax.returns(token!, signal),
    { enabled: Boolean(token) },
  );
  const vatReturns = vatReturnsQuery.data ?? [];
  const selectedPeriod = finance?.periods.find((period) => period.id === periodId);
  const closeChecklistQuery = useDocument(
    queryKeys.accounting.closeChecklist(periodId || "none"),
    ({ signal }) => v1Api.finance.fiscalPeriodCloseChecklist(token!, periodId, signal),
    { enabled: Boolean(token && periodId && selectedPeriod?.status === "open") },
  );
  const closeChecklist = closeChecklistQuery.data ?? null;
  const loadingCloseChecklist = closeChecklistQuery.isFetching;
  const createFiscalYearAction = useAction({
    mutationFn: (body: { year_label: string; start_date: string; end_date: string }) =>
      v1Api.finance.createFiscalYear(token!, body),
    invalidate: [queryKeys.accounting.workspaceLists()],
  });
  const prepareVatAction = useAction({
    mutationFn: (id: string) => v1Api.tax.prepareReturn(token!, id),
    invalidate: [queryKeys.accounting.taxReturnLists()],
  });
  const approveVatAction = useAction({
    mutationFn: (id: string) => v1Api.tax.approveReturn(token!, id, "Variance acceptable"),
    invalidate: [queryKeys.accounting.taxReturnLists()],
  });
  const lockVatAction = useAction({
    mutationFn: (id: string) => v1Api.tax.lockReturn(token!, id),
    invalidate: [queryKeys.accounting.taxReturnLists()],
  });
  const closePeriodAction = useAction({
    mutationFn: (input: { periodId: string; reason: string }) =>
      v1Api.finance.closeFiscalPeriod(token!, input.periodId, input.reason),
    invalidate: [queryKeys.accounting.workspaceLists(), queryKeys.accounting.snapshotLists()],
  });

  useEffect(() => {
    if (periodId || !finance?.periods.length) return;
    const today = new Date().toISOString().slice(0, 10);
    const current = finance.periods.find(
      (period) =>
        period.status === "open" &&
        period.start_date &&
        period.end_date &&
        period.start_date <= today &&
        period.end_date >= today,
    );
    setPeriodId(
      current?.id ||
        finance.periods.find((period) => period.status === "open")?.id ||
        finance.periods[0].id,
    );
  }, [finance?.periods, periodId]);

  const journalSource = liveJournal ?? defaultJournal;
  const pnlSource = livePnl ?? pnl;
  const liveProfitLoss = finance?.profitLoss;
  const revenue = liveProfitLoss
    ? liveProfitLoss.lines
        .filter((row) => row.account_type === "income")
        .reduce((sum, row) => sum + Number(row.amount || 0), 0)
    : pnlSource.reduce((sum, row) => sum + row.revenue, 0);
  const expenses = liveProfitLoss
    ? liveProfitLoss.lines
        .filter((row) => row.account_type === "expense")
        .reduce((sum, row) => sum + Math.abs(Number(row.amount || 0)), 0)
    : pnlSource.reduce((sum, row) => sum + row.expenses, 0);
  const net = revenue - expenses;

  const journalRows = journalSource
    .filter(
      (j) =>
        j.d.includes(q) ||
        j.a.toLowerCase().includes(q.toLowerCase()) ||
        j.desc.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "account") return a.a.localeCompare(b.a);
      return b.d.localeCompare(a.d);
    });
  const totalPages = Math.max(1, Math.ceil(journalRows.length / pageSize));
  const paged = journalRows.slice((page - 1) * pageSize, page * pageSize);
  const forecast: Array<{ label: string; value: number }> = [];
  const exportAccounting = () => {
    exportWorkbook("ayawin-stock-solution-accounting.xlsx", [
      {
        name: "Journal",
        rows: journalRows.map((j) => ({
          Date: j.d,
          Account: j.a,
          Description: j.desc,
          Debit: j.db,
          Credit: j.cr,
        })),
      },
      {
        name: "P&L",
        rows: pnlSource.map((row) => ({
          Month: row.month,
          Revenue: row.revenue,
          Expenses: row.expenses,
          Profit: row.revenue - row.expenses,
        })),
      },
      {
        name: "Aging",
        rows: aging.map((row) => ({
          Bucket: row.bucket,
          Receivable: row.ar,
          Payable: row.ap,
        })),
      },
      {
        name: "Cash Flow",
        rows: forecast.map((row) => ({
          Period: row.label,
          Value: row.value,
        })),
      },
    ]);
  };

  const createFiscalYear = async () => {
    if (!token) return;
    if (!yearLabel.trim() || !yearStart || !yearEnd) {
      toast.error("Enter a year label and both dates before saving");
      return;
    }
    setYearCreating(true);
    try {
      await createFiscalYearAction.mutateAsync({
        year_label: yearLabel.trim(),
        start_date: yearStart,
        end_date: yearEnd,
      });
      toast.success("Fiscal year created");
      await financeQuery.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create fiscal year");
    } finally {
      setYearCreating(false);
    }
  };

  const prepareVatReturn = async () => {
    if (!token || !periodId) return;
    try {
      await prepareVatAction.mutateAsync(periodId);
      await vatReturnsQuery.refetch();
      toast.success("VAT working paper prepared");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to prepare VAT return");
    }
  };

  const approveVatReturn = async (id: string) => {
    if (!token) return;
    try {
      await approveVatAction.mutateAsync(id);
      await vatReturnsQuery.refetch();
      toast.success("VAT return approved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to approve VAT return");
    }
  };

  const lockVatReturn = async (id: string) => {
    if (!token) return;
    try {
      await lockVatAction.mutateAsync(id);
      await vatReturnsQuery.refetch();
      toast.success("VAT return locked");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to lock VAT return");
    }
  };

  const exportAccountingPdf = async () => {
    const element = document.querySelector(".printable");
    if (!element) return;
    try {
      await exportElementAsPdf("accounting-report.pdf", element as HTMLElement);
    } catch (error) {
      console.error(error);
    }
  };

  const closeFiscalPeriod = async () => {
    if (!token || !periodId || !closeReason.trim()) return;
    setClosing(true);
    try {
      await closePeriodAction.mutateAsync({ periodId, reason: closeReason.trim() });
      toast.success("Fiscal period closed");
      await financeQuery.refetch();
      await queryClient.invalidateQueries({
        queryKey: queryKeys.accounting.closeChecklist(periodId),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to close period");
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="printable">
      <PageHeader
        title="Accounting & Finance"
        description="General Ledger, AR/AP, VAT & Excise returns, P&L."
        actions={<AccountingExportActions
          onPrint={() => window.print()}
          onPdf={() => void exportAccountingPdf()}
          onWorkbook={exportAccounting}
        />}
      />

      <AccountingSummaryCards revenue={revenue} expenses={expenses} net={net} journalEntries={journalRows.length} />

      <QuietNote
        scenario="accounting"
        contextKey={`${q}-${sort}`}
        context={{ q, sort, journalRows, pnl, aging }}
        className="mb-4"
      />

      <CashFlowForecastCard forecast={forecast} />

      <FiscalPeriodControls
        periods={finance?.periods ?? []}
        periodId={periodId}
        closeReason={closeReason}
        closing={closing}
        loadingChecklist={loadingCloseChecklist}
        canClose={Boolean(closeChecklist?.ready_to_close && closeReason.trim())}
        onPeriodChange={setPeriodId}
        onReasonChange={setCloseReason}
        onClose={() => void closeFiscalPeriod()}
      />

      <FiscalYearSetupPanel
        yearLabel={yearLabel}
        yearStart={yearStart}
        yearEnd={yearEnd}
        creating={yearCreating}
        onYearLabelChange={setYearLabel}
        onYearStartChange={setYearStart}
        onYearEndChange={setYearEnd}
        onCreate={() => void createFiscalYear()}
      />

      {finance?.periods.find((period) => period.id === periodId)?.status === "open" && (
        <PeriodCloseChecklistCard loading={loadingCloseChecklist} checklist={closeChecklist} />
      )}

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
      >
        <TabsList>
          <TabsTrigger value="pnl">P&L</TabsTrigger>
          <TabsTrigger value="aging">Aging</TabsTrigger>
          <TabsTrigger value="vat">VAT & Excise (KRA)</TabsTrigger>
          <TabsTrigger value="ledger">General Ledger</TabsTrigger>
          <TabsTrigger value="trial-balance">Trial Balance</TabsTrigger>
          <TabsTrigger value="balance-sheet">Balance Sheet</TabsTrigger>
        </TabsList>

        <TabsContent value="pnl" className="mt-4">
          <ProfitLossChart data={pnlSource} />
        </TabsContent>

        <TabsContent value="aging" className="mt-4">
          <AgingPanel rows={aging} />
        </TabsContent>

        <TabsContent value="trial-balance" className="mt-4">
          <TrialBalanceTable trialBalance={finance?.trialBalance} />
        </TabsContent>

        <TabsContent value="balance-sheet" className="mt-4">
          <BalanceSheetTable lines={finance?.balanceSheet ?? []} />
        </TabsContent>

        <TabsContent value="vat" className="mt-4">
          <VatReturnsPanel
            returns={vatReturns}
            onPrepare={() => void prepareVatReturn()}
            onApprove={(id) => void approveVatReturn(id)}
            onLock={(id) => void lockVatReturn(id)}
          />
        </TabsContent>

        <TabsContent value="ledger" className="mt-4">
          <GeneralLedgerPanel
            rows={paged}
            query={q}
            sort={sort}
            page={page}
            totalPages={totalPages}
            totalRows={journalRows.length}
            pageSize={pageSize}
            onQueryChange={(value) => { setQ(value); setPage(1); }}
            onSortChange={setSort}
            onPageChange={setPage}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
