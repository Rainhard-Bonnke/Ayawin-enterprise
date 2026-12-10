// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WarehouseDirectory } from "./WarehouseDirectory";

describe("WarehouseDirectory", () => {
  afterEach(cleanup);

  it("shows matched warehouse rows and delegates search changes", () => {
    const onSearchChange = vi.fn();
    render(<WarehouseDirectory rows={[{ id: "wh-1", name: "Main warehouse", location: "Nairobi", manager: "Amina" }]} query="main" onSearchChange={onSearchChange} />);
    expect(screen.getByText("Amina")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search warehouse or manager..."), { target: { value: "Amina" } });
    expect(onSearchChange).toHaveBeenCalledWith("Amina");
  });

  it("shows the no matches state", () => {
    render(<WarehouseDirectory rows={[]} query="missing" onSearchChange={vi.fn()} />);
    expect(screen.getByText(/no warehouses match your filters/i)).toBeTruthy();
  });
});
