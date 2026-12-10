# Supplier credit notes

Supplier return credit notes are prepared from eligible supplier return claims and matched to source invoice lines. Posting and cancellation remain in the page workflow and use the existing API mutations.

The register is extracted into `src/features/supplier-credit-notes/components/SupplierCreditRegister.tsx`. It preserves the maker-checker rule: the preparer cannot post their own draft; another user with approval permission can post it; preparers can cancel drafts, and Admin can cancel. The parent page is 715 lines and remains above the 400-line target.

## Verification

- Register maker-checker, action delegation, and loading/empty states: `src/features/supplier-credit-notes/components/SupplierCreditRegister.test.tsx`
- Draft and posting rules: `src/lib/schemas/supplierCreditNotes.ts`

## UAT

1. As Procurement Officer, prepare a supplier return credit note and confirm the draft appears in the register.
2. Confirm its preparer cannot post the draft. As a separate approver, post it and verify the displayed posted status and journal reference.
3. Confirm the preparer can cancel a draft and an administrator can cancel a draft; verify posted notes do not offer draft actions.
4. Check the register loading and empty states.
