# Delivery and logistics

The delivery register loads through TanStack Query and keeps its filters in the URL. Delivery proof is retrieved when a delivery is opened, and proof attachments are uploaded using `useUploadDeliveryProofAttachment` under `src/features/delivery/hooks/`. After an upload, the action invalidates the delivery register and the page refreshes the proof detail. Attachment downloads remain read operations.

## Verification

- Attachment mutation invalidation: `src/features/delivery/hooks/useUploadDeliveryProofAttachment.test.tsx`
- UAT: [Delivery UAT](../UAT/delivery.md)

The upload hook does not change attachment validation, authorization, or storage behavior.
