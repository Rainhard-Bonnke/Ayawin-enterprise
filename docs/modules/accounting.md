# Accounting and Finance

The Accounting page presents period-based profit and loss, aging, VAT, general ledger, trial balance, and balance sheet information from the finance workspace and accounting snapshot APIs. Its P&L chart, summary cards, aging table, VAT returns panel, general ledger, fiscal year form, period controls, export actions, cash flow card, and close checklist are extracted into typed feature components. Display state and action delegation have component coverage; data fetching and financial mutations remain page-owned and use shared query hooks.

The Accounting page is 385 lines and meets the 400-line route limit.

## Verification

- Cash flow values and unavailable-data state: `src/features/accounting/components/CashFlowForecastCard.test.tsx`
- Aging empty state and receivable/payable values: `src/features/accounting/components/AgingPanel.test.tsx`
- General Ledger rows, URL filter delegation, and empty state: `src/features/accounting/components/GeneralLedgerPanel.test.tsx`
- Fiscal year form changes and create action delegation: `src/features/accounting/components/FiscalYearSetupPanel.test.tsx`
- Fiscal period selection/reason and locked close action: `src/features/accounting/components/FiscalPeriodControls.test.tsx`
- Accounting export action delegation and summary values: `src/features/accounting/components/AccountingExportActions.test.tsx`, `src/features/accounting/components/AccountingSummaryCards.test.tsx`
- P&L comparison chart heading: `src/features/accounting/components/ProfitLossChart.test.tsx`
- VAT return empty/list states and workflow action delegation: `src/features/accounting/components/VatReturnsPanel.test.tsx`
- Period close checklist loading, blocked, and ready states: `src/features/accounting/components/PeriodCloseChecklistCard.test.tsx`
- Trial balance rows, totals, and empty state: `src/features/accounting/components/TrialBalanceTable.test.tsx`
- Balance sheet account rows and empty state: `src/features/accounting/components/BalanceSheetTable.test.tsx`

## UAT

1. Sign in as an authorized Accountant and select an open fiscal period.
2. Open the Trial Balance tab and verify account codes/names, debit and credit values, and period totals against the selected reporting period.
3. Open the Balance Sheet tab and verify account type and balances for the selected period.
4. Select a period without activity and confirm the empty state appears without failing the page.
