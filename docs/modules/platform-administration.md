# Platform and Administration: approvals

## Current implementation

Approval workflows, requests, actions, delegations, and escalation events are persisted in PostgreSQL. Requests retain a snapshot of the selected workflow steps so edits to a workflow do not rewrite requests already in progress.

- Workflow configuration: `erp_approval_workflows` and `erp_approval_steps`.
- Requests and decisions: `erp_approval_requests` and `erp_approval_actions`.
- Time-bounded delegation: `erp_approval_delegations`.
- Escalation history: `erp_approval_escalations`.
- Requests are company-scoped; request actions lock the request row, and duplicate action attempts are rejected.
- A requester cannot approve their own request. Parallel steps can require all configured approvers or any one approver.
- Escalation is optional per step and requires both a positive delay and a configured role, user, or position target.
- Position-based eligibility resolves the acting user's position from their active, company-scoped employee record; callers cannot supply a position to gain approval access.

The Approvals Inbox is available at `/platform/approvals`. It includes assigned, delegated, and history views, a workflow editor for users with `foundation.edit`, and time-bounded delegation management. The worker runs with `npm run worker:approvals`; Docker Compose and Render worker definitions invoke it.

Above-limit Sales discounts and credit overrides submit decisions through this engine. Sales orders remain blocked from confirmation until the discount workflow completes or a valid credit override is approved.

## API

All routes are under `/api/v1/platform` and require `authenticateErp`.

| Route | Permission | Purpose |
|---|---|---|
| `GET /approvals/requests?view=my_pending` | `approvals.view` | Assigned pending requests |
| `GET /approvals/requests?view=delegated_to_me` | `approvals.view` | Requests delegated to the current user |
| `GET /approvals/requests?view=history` | `approvals.view` | Requests where the current user acted |
| `POST /approvals/requests` | `approvals.create` | Submit a configured workflow request |
| `POST /approvals/requests/:id/actions` | `approvals.approve` | Approve, reject, return, or delegate |
| `GET /approvals/workflows` | `approvals.view` or `foundation.view` | List company workflows |
| `PUT /approvals/workflows/:documentType` | `foundation.edit` | Replace a workflow definition |
| `GET /approvals/delegations` | `approvals.view` | List delegations involving the current user |
| `POST /approvals/delegations` | `approvals.create` | Create a time-bounded delegation |

Approval mutations run in a tenant-scoped transaction and are audit logged. Delegations are limited to active users in the same company.

## Remaining Phase 2.1 work

This implementation does not complete Phase 2.1. Existing financial, payroll, procurement, HR, inventory, and asset approval/posting routes still need to be wired to the engine and gated from posting until their workflows complete. The reusable `ApprovalTimeline` is currently shown in the inbox; it is not yet attached to every document screen. Required API-restart and real concurrent-approval integration tests also remain.
