# Expenses Management

Expense claims and reimbursement state are read through the v1 API and TanStack Query. Receipt uploads use `useUploadExpenseReceipt` in `src/features/expenses-management/hooks/`; a successful upload invalidates the expense summary so updated attachment state is fetched without a page-specific refetch. Claim approval and reimbursement actions remain in the page's existing query mutation hooks.

## Verification

- Receipt upload invalidation: `src/features/expenses-management/hooks/useUploadExpenseReceipt.test.tsx`
- Backend claim and reimbursement workflows: `backend/test/e2e/expense-claim-workflow.test.js` (latest repository run failed at claim creation with HTTP 404; see module matrix for baseline test status).
- UAT: [Expense UAT](../UAT/expenses-management.md)
