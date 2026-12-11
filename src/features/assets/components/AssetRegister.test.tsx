// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssetRegister } from "./AssetRegister";

const asset = {
  id: "asset-1", asset_code: "TRUCK-01", name: "Delivery truck", category: "Vehicles",
  acquisition_date: "2025-01-01", acquisition_cost: 2400000, residual_value: 0,
  useful_life_months: 60, location: "Nairobi", serial_number: "SER-1", status: "active" as const, notes: "",
  acquisition_approval_status: "approved" as const, disposal_approval_status: "none" as const,
  pending_disposal: null, disposal_details: null,
  approval_history: [],
};

describe("AssetRegister", () => {
  afterEach(cleanup);

  it("delegates search and disposal while displaying asset values", () => {
    const onSearch = vi.fn();
    const onDispose = vi.fn();
    render(<AssetRegister assets={[asset]} loading={false} query="" onSearch={onSearch} onDispose={onDispose} onRemove={vi.fn()} />);

    expect(screen.getByText("Delivery truck")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search assets"), { target: { value: "TRUCK" } });
    fireEvent.click(screen.getByRole("button", { name: "Dispose" }));
    expect(onSearch).toHaveBeenCalledWith("TRUCK");
    expect(onDispose).toHaveBeenCalledWith(asset);
  });

  it("shows loading and empty states", () => {
    const { rerender } = render(<AssetRegister assets={[]} loading query="" onSearch={vi.fn()} onDispose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText(/loading asset register/i)).toBeTruthy();
    rerender(<AssetRegister assets={[]} loading={false} query="" onSearch={vi.fn()} onDispose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText(/no assets in this register yet/i)).toBeTruthy();
  });

  it("keeps an acquisition awaiting approval out of disposal actions", () => {
    const pendingAsset = { ...asset, acquisition_approval_status: "pending" as const };
    render(<AssetRegister assets={[pendingAsset]} loading={false} query="" onSearch={vi.fn()} onDispose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText("Acquisition pending")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dispose" })).toBeNull();
  });

  it("keeps a disposal pending until an approver acts", () => {
    const pendingAsset = { ...asset, disposal_approval_status: "pending" as const };
    render(<AssetRegister assets={[pendingAsset]} loading={false} query="" onSearch={vi.fn()} onDispose={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText("Disposal pending approval")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dispose" })).toBeNull();
  });

  it("shows approval actions in the asset record timeline", () => {
    const approvedAsset = {
      ...asset,
      approval_history: [{
        document_type: "finance.asset_acquisition",
        status: "approved",
        actions: [{ action: "approve", actorId: "finance-manager", timestamp: "2026-01-01T10:00:00Z" }],
      }],
    };
    render(<AssetRegister assets={[approvedAsset]} loading={false} query="" onSearch={vi.fn()} onDispose={vi.fn()} onRemove={vi.fn()} />);
    fireEvent.click(screen.getByText("Approval timeline"));
    expect(screen.getByText("finance.asset acquisition · approved")).toBeTruthy();
    expect(screen.getByText("approve")).toBeTruthy();
  });
});
