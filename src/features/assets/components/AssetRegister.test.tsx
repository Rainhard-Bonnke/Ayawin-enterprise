// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssetRegister } from "./AssetRegister";

const asset = {
  id: "asset-1", asset_code: "TRUCK-01", name: "Delivery truck", category: "Vehicles",
  acquisition_date: "2025-01-01", acquisition_cost: 2400000, residual_value: 0,
  useful_life_months: 60, location: "Nairobi", serial_number: "SER-1", status: "active" as const, notes: "",
};

describe("AssetRegister", () => {
  afterEach(cleanup);

  it("delegates search and disposal while displaying asset values", () => {
    const onSearch = vi.fn();
    const onDispose = vi.fn();
    render(<AssetRegister assets={[asset]} loading={false} query="" onSearch={onSearch} onDispose={onDispose} onRestore={vi.fn()} onRemove={vi.fn()} />);

    expect(screen.getByText("Delivery truck")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search assets"), { target: { value: "TRUCK" } });
    fireEvent.click(screen.getByRole("button", { name: "Dispose" }));
    expect(onSearch).toHaveBeenCalledWith("TRUCK");
    expect(onDispose).toHaveBeenCalledWith(asset);
  });

  it("shows loading and empty states", () => {
    const { rerender } = render(<AssetRegister assets={[]} loading query="" onSearch={vi.fn()} onDispose={vi.fn()} onRestore={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText(/loading asset register/i)).toBeTruthy();
    rerender(<AssetRegister assets={[]} loading={false} query="" onSearch={vi.fn()} onDispose={vi.fn()} onRestore={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText(/no assets in this register yet/i)).toBeTruthy();
  });
});
