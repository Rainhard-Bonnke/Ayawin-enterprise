# Master Data

## Current workspace

Master Data presents product items, tax rates, customers, suppliers, warehouses, and CSV import in URL-addressable tabs. CSV parsing and import submission now live in `src/features/master-data/hooks/useMasterDataImport.ts`, and the picker/control panel is in `src/features/master-data/components/MasterDataImportPanel.tsx`. CSV parsing supports quoted commas, escaped quotes, and CRLF input. After a successful import, the matching product or customer query is invalidated.

VAT rate history is isolated in `src/features/master-data/components/TaxSettingsPanel.tsx`. The RHF/Zod form validates configured rates, real effective dates, and the VAT0 zero-only rule through `src/lib/schemas/masterData.ts`. Saving uses the shared action hook and invalidates the tax-rate query; rates remain tenant-configured.

The product item list and editor are isolated in `src/features/master-data/components/ItemsPanel.tsx`, with payload normalization tested in `src/features/master-data/hooks/masterItemForm.ts`. The shared `MasterDataField` associates visible labels with their inputs. Item edits retain the existing KRA mapping, tax treatment, and lot tracking fields. The long editor dialog scrolls within the viewport so every field remains reachable on smaller screens.

Customer and supplier lists and forms live in `src/features/master-data/components/PartyPanel.tsx`. Their create/edit form uses React Hook Form with Zod validation backed by the shared Kenyan KRA PIN, phone, and exact-cent money schemas. `buildMasterPartyPayload` keeps the existing customer and supplier API field mappings covered by unit tests.

Warehouse list and edit/create actions live in `src/features/master-data/components/WarehousesPanel.tsx`. The form uses React Hook Form and Zod, validates optional Kenyan phone numbers, and maps blank optional values out of the API payload through `buildMasterWarehousePayload`.

The main workspace now contains only query loading, URL-backed tabs/search, and panel composition. It uses the existing v1 APIs and permission checks; these extractions add no migration or permission. The feature page is now 300 lines; the item, party, and warehouse panels are 396, 239, and 212 lines.

## Verification

- UAT: [Master Data UAT](../UAT/master-data.md)
- Browser journey: `e2e/master-data-import.spec.ts`
- Browser journey: `e2e/master-data-tax-rate.spec.ts`
- Browser journey: `e2e/master-data-items.spec.ts`
- Browser journey: `e2e/master-data-parties.spec.ts`
- Browser journey: `e2e/master-data-warehouses.spec.ts`
- CSV parser tests: `src/features/master-data/hooks/useMasterDataImport.test.ts`
- VAT version rule tests: `src/features/master-data/hooks/vatRateRules.test.ts`
- VAT form schema tests: `src/features/master-data/hooks/vatRateForm.test.ts`
- Item payload tests: `src/features/master-data/hooks/masterItemForm.test.ts`
- Party schema and API payload tests: `src/features/master-data/hooks/masterPartyForm.test.ts`
- Warehouse schema and API payload tests: `src/features/master-data/hooks/masterWarehouseForm.test.ts`
