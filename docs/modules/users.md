# Users and Access Control

The Users page is available at `/users`. The invite, role creation, IP allowlist, and MFA forms use React Hook Form and Zod. Invite validation covers required identity fields, email, and an optional Kenyan phone number; CIDR input validates IPv4/IPv6 addresses and prefix lengths; MFA setup requires the current password and verification requires six digits. User, role/permission, and security registers load through TanStack Query. Creating a user uses `useCreateUserInvite`, which invalidates the users list after success. Updating role permissions uses `useUpdateRolePermissions`, which invalidates the current administrator's role query after success. IP allowlist create/delete and session revoke actions use `useUserSecurityActions`, which invalidates the current administrator's security register after each successful action. Role creation and user deactivation use `useUserAdministrationActions` and invalidate their registers; MFA setup/verification also use the hook, and successful verification invalidates the users list. Invite audit context contains only username and role; it does not include the submitted password.

The user search, role/sort filters, table, loading/error/empty states, confirmation-gated deactivation, and pagination are extracted into `src/features/users/components/UserRegister.tsx`. URL-backed filter state, query data, and permission-checked deactivation remain owned by the page.

Active device sessions are rendered by `src/features/users/components/ActiveSessionsPanel.tsx`; loading, retryable errors, empty state, device summary, and revoke delegation are covered by its component tests. The Users page is 974 lines and remains above the 400-line target.

## Verification

- Invite mutation and list invalidation: `src/features/users/hooks/useCreateUserInvite.test.tsx`
- Invite validation: `src/features/users/schemas.test.ts`
- Role permission mutation and query invalidation: `src/features/users/hooks/useUpdateRolePermissions.test.tsx`
- IP allowlist and session mutation invalidation: `src/features/users/hooks/useUserSecurityActions.test.tsx`
- Role creation, user deactivation, and MFA mutations: `src/features/users/hooks/useUserAdministrationActions.test.tsx`
- Users security mutation journey: `e2e/users-security-actions.spec.ts`
- User register rendering, search delegation, state handling, and deactivation confirmation: `src/features/users/components/UserRegister.test.tsx`
- Active sessions state and revoke delegation: `src/features/users/components/ActiveSessionsPanel.test.tsx`
- Existing user and access routes are permission-gated by the platform registry and backend route middleware.

## UAT

1. Open `/users` as an authorized administrator and confirm the user, roles, and security registers load.
2. Invite a user with the required identity and role fields; confirm the invite is created and the list refreshes through query invalidation.
3. Confirm invalid submissions are rejected and users without administration access cannot open the route or call the user APIs.
