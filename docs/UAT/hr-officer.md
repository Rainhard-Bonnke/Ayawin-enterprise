# HR Officer UAT

## Setup

- Sign in as HR Officer using synthetic employee data and a disposable payroll month.
- Confirm employee statutory identifiers are test values and not real personal data.

## Journey

- Create or update an employee record and verify it appears in the employee register.
- Record attendance and submit a leave application; verify status and employee association.
- From `/my-work`, submit a leave request, encash an eligible leave balance, submit an employee claim, and request a profile change. Confirm each successful action appears in refreshed self-service data.
- Create a draft payroll run, inspect payslips and the statutory report, then post only under the approved test procedure.
- Review the remittance register and verify amounts reconcile to the posted run.
- Open `/hr?tab=attendance` directly and verify employee, department, and clock data appear; use browser Back and Forward between attendance and payroll to confirm URL-backed tab state.
- Open `/hr?tab=employees&q=Amina` directly and verify the employee search filter remains applied while other employees are excluded.
- Open `/hr?tab=leave` directly and verify employee, leave type, dates, requested days, and approval status appear in the register.
- Open `/hr?tab=recruitment` directly and verify requisition, vacancy, candidate, and open-role summaries plus requisition details.
- From the employee register, open onboarding, update a checklist item, save, and verify the returned success state and document list.
- Link a test employee to a user account and confirm the employee register refreshes without a manual reload.
- Open employee lifecycle history and verify a pending change shows approve/reject controls only to an approver; confirm the controls remain disabled until a decision note of at least five characters is entered.
- Open `/hr?tab=payroll` directly, select a payroll run, and verify statutory totals, remittances, and payslips load; use browser Back and Forward after changing tabs to confirm the selected tab is URL-backed.

## Authorization checks

- Verify the HR Officer cannot approve accounting-period closure, manage user roles, or access unrelated integration secrets.
- Verify no statutory filing export is presented as agency-approved; exports remain disabled until templates are verified.

## Result

- Record tester, date, company, build, evidence links, pass/fail, and defects. Delete synthetic employee data after the test cycle.
