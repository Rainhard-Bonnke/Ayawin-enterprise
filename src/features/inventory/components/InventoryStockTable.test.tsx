// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BackendInventoryItem } from "@/lib/api-types";
import { InventoryStockTable } from "./InventoryStockTable";

const stockItem: BackendInventoryItem = {
  item_id: "item-1",
  product_id: 1,
  name: "Orange Soda",
  sku: "SODA-1",
  category: "Soft Drinks",
  brand: "Ayawin",
  abv: 0,
  pack_size: "500ml",
  cost_price: 18,
  retail_price: 25,
  min_stock: 5,
  warehouse_id: "warehouse-1",
  warehouse: "Nairobi",
  stock: 4,
  reserved_quantity: 1,
  available_quantity: 3,
  expiry_date: "2026-11-20",
};

describe("InventoryStockTable", () => {
  it("renders stock balances, prices, expiry, and low-stock emphasis", () => {
    render(<InventoryStockTable rows={[stockItem]} />);
    const row = screen.getByRole("row", { name: /SODA-1/ });
    expect(row.textContent).toContain("Orange Soda");
    expect(row.textContent).toContain("Soft Drinks");
    expect(row.textContent).toContain("KES 18");
    expect(row.textContent).toContain("KES 25");
    expect(row.textContent).toContain("3");
    expect(row.textContent).toContain("reorder at 5");
    expect(row.textContent).toContain("20/11/2026");
  });

  it("shows a loading row", () => {
    render(<InventoryStockTable rows={[]} loading />);
    expect(screen.getByText("Loading inventory...")).toBeTruthy();
  });

  it("shows an empty-filter result", () => {
    render(<InventoryStockTable rows={[]} />);
    expect(screen.getByText("No stock items match your filters.")).toBeTruthy();
  });

  it("shows an unavailable state after the stock query fails", () => {
    render(<InventoryStockTable rows={[]} error />);
    expect(screen.getByText("Inventory data could not be loaded.")).toBeTruthy();
  });
});
