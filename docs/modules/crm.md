# CRM and quotations

CRM leads, opportunities, activities, and quotations are managed from the CRM workspace. The lead register is extracted into `src/features/crm/components/LeadRegister.tsx`. It renders the searchable lead list and delegates stage changes, conversion, and archiving to the page's existing query mutations. It shows loading, retryable error, and empty states; workflow actions remain permission-gated by the page's `sales.create` check.

The CRM page remains above the 400-line target (803 lines); lead creation/activity forms, opportunities, and quotation workflows still need decomposition.

## Verification

- Lead register actions, permissions, search, and states: `src/features/crm/components/LeadRegister.test.tsx`
- CRM API workflow: `e2e/crm-workflow.spec.ts`
- CRM form schemas: `src/features/crm/schemas.test.ts`

## UAT

1. Open CRM as a user with sales create permission. Search for a lead, change its stage, convert a lead, and archive another; confirm each successful action refreshes the register.
2. Open CRM as a read-only sales user. Confirm lead details remain readable and stage, convert, and archive actions are disabled.
3. Verify the register's loading, retryable error, and empty states.
