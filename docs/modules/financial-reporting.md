# Financial Reporting

Financial Reporting is available from Finance and Accounting at `/financial-reporting`. It loads statements for the selected fiscal period, compares the immediately preceding period, filters profit and loss lines by account type, links account lines to the general ledger, and exports the statements.

Management pack readiness is derived from the selected period's live finance close checklist and matching VAT return record. VAT return status is labeled as a working paper when the API reports `working_paper_only`; a locked working paper is not presented as filed. Missing and loading data have explicit states.

## Verification

- Readiness states and live values: `src/features/financial-reporting/components/FinancialCloseReadiness.test.tsx`
- Period comparison, account filters, ledger drill-through, export, and axe: `e2e/financial-reporting.spec.ts`

## UAT

1. Sign in as Finance Manager and choose a fiscal period. Compare revenue and operating costs with the preceding period.
2. Filter the profit and loss detail by account type, then open an account's General Ledger link.
3. Export the statements and check the workbook contains the selected period's statements.
4. Verify trial balance status, VAT return status, and close checklist reflect the selected period's live records. A locked working paper must not be labeled filed.
5. Verify loading and API error states when the reporting, VAT, or checklist services are unavailable.
