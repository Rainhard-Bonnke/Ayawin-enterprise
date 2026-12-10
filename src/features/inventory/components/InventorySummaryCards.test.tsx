// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InventorySummaryCards } from "./InventorySummaryCards";

describe("InventorySummaryCards", () => {
  it("shows stock summaries and expiry tracking status", () => {
    render(
      <InventorySummaryCards
        totalValue={1250}
        skuCount={4}
        lowStockCount={2}
        expiryCount={1}
        hasExpiry={true}
      />,
    );

    expect(screen.getByText("Stock Value · all locations")).toBeTruthy();
    expect(screen.getByText("Unique SKUs")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
  });

  it("shows loading and unavailable states without formatting stale values", () => {
    const { rerender } = render(
      <InventorySummaryCards
        totalValue={1250}
        skuCount={4}
        lowStockCount={2}
        expiryCount={1}
        hasExpiry={true}
        loading
      />,
    );
    expect(screen.getAllByText("Loading")).toHaveLength(4);

    rerender(
      <InventorySummaryCards
        totalValue={1250}
        skuCount={4}
        lowStockCount={2}
        expiryCount={1}
        hasExpiry={true}
        error
      />,
    );
    expect(screen.getAllByText("Unavailable")).toHaveLength(4);
  });

  it("indicates when expiry tracking data is absent", () => {
    render(
      <InventorySummaryCards
        totalValue={0}
        skuCount={0}
        lowStockCount={0}
        expiryCount={0}
        hasExpiry={false}
      />,
    );
    expect(screen.getByText("Not available")).toBeTruthy();
  });
});
