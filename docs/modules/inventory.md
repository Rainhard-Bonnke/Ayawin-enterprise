# Inventory

## Current workspace

The inventory workspace reads stock-on-hand, warehouse, item-catalog, and open inventory finding data through the v1 API. Search, category, warehouse, sort, and page selections are URL-backed. Stock rows are normalized and query state is managed in `src/features/inventory/hooks/useInventoryWorkspace.ts`; stock analysis and finding review actions remain in the page. The rule-based review queue rendering lives in `src/features/inventory/components/InventoryFindingQueue.tsx`; the page retains analyze and review mutations and passes them as callbacks. Warehouse transfer rendering lives in `src/features/inventory/components/InventoryTransferDialog.tsx`, while validation and dispatch remain in the page.

The inventory feature page is now 387 lines. Summary KPI cards, the analysis queue, reorder/expiry panels, stock table, filters, and transfer dialog are rendered by components under `src/features/inventory/components/`. `InventoryStockFilters` receives URL-backed values and callbacks so search, category, warehouse and sort changes stay synchronized with the page; `InventoryStockTable` receives filtered/paged rows and renders balances, prices, expiry, loading, empty-filter, and query-error states. The transfer form exposes notes and is shown only to users with `inventory.adjust`; dispatch and receipt API routes require `inventory.adjust` and `inventory.approve`, respectively. This filter UI extraction did not change accounting or stock movement rules.

Material Returns is listed from posted material issues and the return register in `src/features/material-returns/components/MaterialReturnsRegister.tsx`; the page owns issue-detail loading, returned-line validation, and submission. The register handles loading, draft-only, and empty states and only exposes Receive return to users with `inventory.material_return.create`. Migration 134 carries forward existing procurement-create grants and grants the operation to inventory administrators. Verification is in `MaterialReturnsRegister.test.tsx` and `backend/test/phase1-navigation-permissions.test.js`.

Material Requisitions uses a tested register component for its three workflow totals, request rows, loading and empty states, and maker/reviewer actions. The page retains draft creation and API mutations. Migration 135 uses `inventory.material_requisition.create` for create, submit, and issue and `inventory.material_requisition.approve` for review, while carrying forward prior Procurement grants. Migration 136 grants Storekeepers review access; the service still rejects self-review. Verification is in `MaterialRequisitionsRegister.test.tsx`, `src/config/modules.test.ts`, `backend/test/phase1-navigation-permissions.test.js`, `backend/test/e2e/material-requisition-workflow.test.js`, and `e2e/material-requisitions.spec.ts`.

## Verification

- UAT: [Inventory workspace UAT](../UAT/inventory.md)
- Browser journey: `e2e/inventory-workspace.spec.ts`
- Stock-row normalization unit test: `src/features/inventory/hooks/useInventoryWorkspace.test.ts`
- Filter toolbar unit test: `src/features/inventory/components/InventoryStockFilters.test.tsx`
