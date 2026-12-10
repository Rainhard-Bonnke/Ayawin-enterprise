# Human Resource

## Current workflow

The HR workspace provides employee, attendance, payroll, recruitment, leave, and control tabs. The current tab is stored in the `tab` URL search parameter, so a selected view can be opened directly and shared.

Employee register, attendance, leave, recruitment, and payroll presentation are isolated in `src/features/hr/components/EmployeeRegisterTab.tsx`, `src/features/hr/AttendanceTab.tsx`, `src/features/hr/LeaveTab.tsx`, `src/features/hr/RecruitmentTab.tsx`, and `src/features/hr/PayrollTab.tsx`. The onboarding dialog is isolated in `src/features/hr/components/EmployeeOnboardingDialog.tsx`; its data loading and save handlers remain in the parent. Payroll calculations and statutory values were not modified.

The employee lifecycle dialog is isolated in `src/features/hr/components/EmployeeLifecycleDialog.tsx`. Lifecycle data loading and mutation handlers remain in the parent; the component retains the separate request/approval permissions, required review note, and effective-date guard.

Lifecycle requested values are built by the tested `src/features/hr/hooks/useEmployeeLifecycle.ts` hook. Lifecycle and onboarding state plus their API actions are managed by `useEmployeeLifecycle` and `useEmployeeOnboarding`; presentation receives their state and handlers from the parent. Payroll run and detail queries plus response normalization are in `src/features/hr/hooks/useHrPayroll.ts`; its run normalization has a unit test. Employee account linking is presented by `src/features/hr/components/EmployeeAccountLinkDialog.tsx`.

Linking an employee account uses `useLinkEmployeeAccount`, a shared query mutation that invalidates the HR employee register after success.

Employee self-service leave requests, leave encashments, employee claims, and profile-change requests use `src/features/my-work/hooks/useSelfServiceActions.ts`. Each successful action invalidates the current employee's self-service workspace; the page no longer refetches manually after these writes.

Payroll run creation and approve, lock, post, and release transitions use `src/features/hr/hooks/useHrPayrollActions.ts`. Mutations invalidate the run list and selected run detail; the page retains its existing permission/state controls and reloads the selected run after the action.

## Verification

- UAT: [HR Officer UAT](../UAT/hr-officer.md)
- Browser journey: `e2e/hr-payroll-tab.spec.ts`
- Browser journey: `e2e/hr-attendance-tab.spec.ts`
- Browser journey: `e2e/hr-employee-tab.spec.ts`
- Browser journey: `e2e/hr-leave-tab.spec.ts`
- Browser journey: `e2e/hr-recruitment-tab.spec.ts`
- Browser journey: `e2e/hr-onboarding-dialog.spec.ts`
- Browser journey: `e2e/hr-lifecycle-dialog.spec.ts`
- Lifecycle rule tests: `src/features/hr/hooks/useEmployeeLifecycle.test.ts`
- Payroll mapping tests: `src/features/hr/hooks/useHrPayroll.test.ts`
- Payroll lifecycle action and invalidation: `src/features/hr/hooks/useHrPayrollActions.test.tsx`
- Employee account-link mutation and invalidation: `src/features/hr/hooks/useLinkEmployeeAccount.test.tsx`
- Employee self-service action and workspace invalidation: `src/features/my-work/hooks/useSelfServiceActions.test.tsx`
- Current HR page size: 400 lines. Payroll query/response mapping and employee account linking dialog are extracted into feature files.
