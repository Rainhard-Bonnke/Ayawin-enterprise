# Route Closures

## Workspace

Route closures are listed under Sales at `/route-closures`. The page loads closures and, for users with fleet load access, driver options through TanStack Query. Service date is shared by the submission form and register. Existing permission checks control who can submit, select another driver, and review a closure.

The route closure register is rendered by `src/features/route-closures/components/RouteClosureRegister.tsx`. It displays delivery and collection totals, cash variance, proof/discrepancy exceptions, status, and reviewer actions. Approval remains blocked while proof is pending and requires a review note when a discrepancy or variance exists. Rejections require a note. Review submissions and query invalidation remain in the page.

## Verification

- Component tests: `src/features/route-closures/components/RouteClosureRegister.test.tsx`
- Browser journey: `e2e/route-closures.spec.ts`
- Existing rules tests: route closure scenarios in `backend/test/sales.test.js`
- Module registry permission: `fleet.view`; submit and approve actions use the existing fleet/sales permissions.

## UAT

1. Open `/route-closures` as a user with `fleet.view` and verify register loading and empty states.
2. Submit a route close as a user with submit permission; verify its date, driver, declared collection, and handover note.
3. Review a submitted close. Confirm approval is disabled while proof is pending and requires a note for a discrepancy or collection variance.
4. Confirm rejection requires a note and users without review permission cannot see reviewer actions.
