# Users and Access Control UAT

1. Sign in as an authorized administrator and open `/users` from Platform and Administration.
2. Search users, filter by role, sort, paginate, and confirm loading/error/empty states. Confirm deactivation requires an explicit confirmation.
3. Invite a user with username, full name, valid email, optional Kenyan phone, role, and password. Confirm invalid email/phone and missing required values are rejected; confirm a created account appears without a manual refresh.
4. Try submitting without a required value and confirm the form rejects the incomplete invite.
5. As an authorized administrator, add and remove an IP allowlist rule and revoke an active session; confirm each security register refreshes after its action. Automated journey: `e2e/users-security-actions.spec.ts`.
6. Create a role and deactivate a test user; confirm the roles and user list refresh without a manual reload. Verify MFA setup requires the current password and a six-digit code; verify the IP allowlist rejects malformed IPv4/IPv6 CIDR values.
7. Sign in as a non-administrator and confirm user administration is unavailable and direct API access is denied.
