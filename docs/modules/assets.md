# Fixed Assets

Fixed Assets provides searchable acquisition records, asset status, disposal, restore, and removal workflows, straight-line depreciation summaries, and depreciation run posting. The register and summary cards are feature components; the acquisition/disposal dialogs, data queries, and financial mutations remain coordinated by the route through shared TanStack Query actions.

## Verification

- Straight-line depreciation rule: `src/features/assets/calculations.test.ts`
- Register filters, asset rows, workflow delegation, loading, and empty state: `src/features/assets/components/AssetRegister.test.tsx`
- Summary card values: `src/features/assets/components/AssetSummaryCards.test.tsx`
- Depreciation run validation and submission: `src/features/assets/components/DepreciationRunDialog.test.tsx`
- Fixed asset list filtering/export and asset register journey: `e2e/financial-reporting.spec.ts`
- Acquisition and disposal validation: `e2e/assets-form.spec.ts`

## UAT

1. Sign in with Finance Manager permissions and open Fixed Assets.
2. Search the register by asset code, name, category, serial number, or location; confirm the URL retains the search query.
3. Verify acquisition value and monthly straight-line depreciation summary figures.
4. Register an asset with valid acquisition cost, residual value, and useful life; confirm invalid residual values are rejected.
5. Post a depreciation run for a valid period and confirm invalid date ranges are rejected.
6. Dispose an active asset with a reason where required; verify gain/loss and status. Restore a disposed asset and verify it returns to the active register.
7. Export the filtered asset register and verify the downloaded workbook.
