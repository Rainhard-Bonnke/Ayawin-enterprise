# Driver and warehouse stock

The Driver & Warehouse Stock screen reads assigned vehicles, vehicle stock, locations, catalog items, and stocktakes through the v1 inventory API. Vehicle creation, warehouse-to-vehicle transfers, stocktake creation/submission/review, and recount reopening use TanStack Query mutation hooks in `src/features/driver-stock/hooks/useDriverStockActions.ts`. Successful writes invalidate the driver workspace; transfers also invalidate the transfer register. Stocktake detail calls remain reads.

The location and vehicle-stock tables live in `src/features/driver-stock/components/VehicleLocationRegisters.tsx`. The physical count session register lives in `src/features/driver-stock/components/StocktakeSessionsRegister.tsx`; it receives action handlers and permission flags from the page and has loading/empty state and authorization tests. The Driver Stock page remains above the 400-line target (666 lines); entry forms and the stocktake detail workflow still need extraction.

## Verification

- Mutation invalidation unit test: `src/features/driver-stock/hooks/useDriverStockActions.test.tsx`
- Location/vehicle-stock register states: `src/features/driver-stock/components/VehicleLocationRegisters.test.tsx`
- Stocktake register action delegation and permission states: `src/features/driver-stock/components/StocktakeSessionsRegister.test.tsx`
- Driver workflow UAT: [Driver UAT](../UAT/driver.md)

The mutation refactor does not change inventory posting, approval, or authorization rules.
