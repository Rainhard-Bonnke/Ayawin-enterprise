import { describe, expect, it } from "vitest";
import { mapInventoryStockRows } from "@/features/inventory/hooks/useInventoryWorkspace";

describe("mapInventoryStockRows", () => {
  it("normalizes stock values and preserves available quantity and expiry date", () => {
    const items = mapInventoryStockRows([
        {
          item_id: 42,
          item_name: "Soda",
          item_code: "SKU-42",
          avg_unit_cost: "18.25",
          reorder_point: "6",
          warehouse_id: 3,
          warehouse_name: "Nairobi",
          quantity: "4",
          reserved_quantity: "1",
          available_quantity: "3",
          nearest_expiry_date: "2027-02-03T00:00:00.000Z",
        },
      ]);
    expect(items[0].retail_price).toBeCloseTo(25.55, 2);
    expect(items).toMatchObject([
      {
        item_id: "42",
        product_id: 1,
        name: "Soda",
        sku: "SKU-42",
        barcode: null,
        category: "",
        brand: null,
        abv: 0,
        pack_size: null,
        cost_price: 18.25,
        min_stock: 6,
        warehouse_id: "3",
        warehouse: "Nairobi",
        stock: 4,
        reserved_quantity: 1,
        available_quantity: 3,
        expiry_date: "2027-02-03",
      },
    ]);
  });
});
