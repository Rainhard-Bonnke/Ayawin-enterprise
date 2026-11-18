# System Settings

The Settings workspace reads warehouse, eTIMS, M-Pesa, and notification-template state through TanStack Query. eTIMS initialization and connection checks, M-Pesa callback-token rotation, and notification-template saves use `useSettingsActions` and invalidate the current user's Settings workspace after success. The warehouse register and notification template editor are extracted into tested components. The Settings tax tab links to Tax Management and no longer presents static rate values without a configured source. The Settings route is 396 lines.

## Verification

- Settings action and query invalidation: `src/features/settings/hooks/useSettingsActions.test.tsx`
- Warehouse filter, row, and empty state: `src/features/settings/components/WarehouseDirectory.test.tsx`
- Notification template field and save delegation: `src/features/settings/components/NotificationTemplateForm.test.tsx`
- Production browser journey: `e2e/settings-module-navigation.spec.ts`; screenshot evidence: `../evidence/settings-tax-management-link.png`
- UAT: [Settings UAT](../UAT/settings.md)
