// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InventoryStockInsights } from "./InventoryStockInsights";

describe("InventoryStockInsights", () => {
  it("shows reorder suggestions and expiry watch rows", () => {
    render(
      <InventoryStockInsights
        reorderRows={[{ sku: "SODA-1", product: "Orange Soda", warehouse: "Nairobi", qty: 8 }]}
        expiringRows={[
          { sku: "SODA-1", name: "Orange Soda", warehouse: "Nairobi", expiry_date: "2026-11-20" },
        ]}
      />,
    );

    expect(screen.getByText("Reorder Draft")).toBeTruthy();
    expect(screen.getByText("Suggested qty: 8")).toBeTruthy();
    expect(screen.getByText("Expiry Watch")).toBeTruthy();
    expect(screen.getAllByText("Orange Soda")).toHaveLength(2);
    expect(screen.getAllByText(/Nairobi/)).toHaveLength(2);
    expect(screen.getByText(/20\/11\/2026/)).toBeTruthy();
  });

  it("distinguishes loading, error, and empty reorder states", () => {
    const { rerender } = render(
      <InventoryStockInsights reorderRows={[]} expiringRows={[]} loading />,
    );
    expect(screen.getByText("Loading reorder recommendations…")).toBeTruthy();

    rerender(<InventoryStockInsights reorderRows={[]} expiringRows={[]} error />);
    expect(screen.getByText("Reorder recommendations could not be loaded.")).toBeTruthy();

    rerender(<InventoryStockInsights reorderRows={[]} expiringRows={[]} />);
    expect(screen.getByText("No items are at or below their reorder point.")).toBeTruthy();
    expect(screen.getByText(/Expiry balances are not returned/)).toBeTruthy();
  });
});
