# UAT: Platform approvals

Run these checks against a disposable test company after applying migrations. Do not use production financial documents.

## Workflow and inbox

1. Sign in as a user with `foundation.edit`; open `/platform/approvals?view=workflows`.
2. Create a test workflow with one role approver and a second sequential step. Save it and refresh; verify the definition is still present.
3. Configure a separate test workflow with two parallel approvers and `requireAll`; verify the workflow editor retains both steps.
4. Sign in as a maker with `approvals.create`; submit a request for the test document type.
5. Verify the request appears in the assigned approver's `My pending` view and the requester cannot approve it.
6. Approve with the first parallel approver. Verify the request stays pending at the same step. Approve with the second approver and verify it advances.
7. Attempt the same approval again. Verify the API rejects the duplicate and only one action is recorded for that actor and step.
8. Use a second pending request to test `reject` and `return`; confirm both final states appear in the request history.

## Delegation and escalation

1. Create a delegation from an eligible approver to another active user in the same company, with a short test-only time window and a restricted document type.
2. Verify the delegated user sees matching requests in `Delegated to me`, but not a request outside the delegation's document types.
3. Approve through the delegation and confirm the acting user and original approver are retained in the action history.
4. Configure a step with a short escalation delay and an escalation target. Keep a request pending beyond the delay.
5. Run `npm run worker:approvals`; verify the request is reassigned to the configured target and one escalation event is recorded. Run the worker again and verify it does not duplicate that escalation.

## Tenant and restart checks

1. Create test requests and delegations in two test companies. Verify users in each company cannot list, read, or act on the other company's requests.
2. Restart the API and worker. Verify workflow definitions, pending requests, actions, delegations, and escalation events remain in PostgreSQL.

## Acceptance gaps

This UAT script covers the platform approval service only. Financial, payroll, procurement, HR, inventory, and asset posting gates, and document-level timelines, are not yet integrated with this engine.
