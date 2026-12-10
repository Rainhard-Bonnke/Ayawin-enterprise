// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InventoryStockFilters } from "./InventoryStockFilters";

afterEach(cleanup);

describe("InventoryStockFilters", () => {
  it("renders available filters and delegates changes to the page", async () => {
    const onQueryChange = vi.fn();
    const onCategoryChange = vi.fn();
    const onWarehouseChange = vi.fn();
    const onSortChange = vi.fn();

    render(
      <InventoryStockFilters
        query=""
        category="all"
        warehouse="all"
        sort="name"
        categories={["Soft Drinks"]}
        warehouses={[{ id: "wh-1", name: "Nairobi", address: "Nairobi" }]}
        onQueryChange={onQueryChange}
        onCategoryChange={onCategoryChange}
        onWarehouseChange={onWarehouseChange}
        onSortChange={onSortChange}
      />,
    );

    expect(screen.getByPlaceholderText("Search SKU, barcode or product name...")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by category" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter by warehouse" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Sort inventory" })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search SKU, barcode or product name..."), {
      target: { value: "SODA" },
    });
    expect(onQueryChange).toHaveBeenCalledWith("SODA");
  });
});
