// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackendSalesOrder } from "@/lib/api-types";
import { SalesOrdersRegister } from "./SalesOrdersRegister";

afterEach(cleanup);

const order: BackendSalesOrder = {
  id: "SO-001", internal_id: "internal-1", date: "2026-11-10", customer: "Kifaru Traders",
  rep: "—", items: 2, total: 1500, status: "Draft",
};

describe("SalesOrdersRegister", () => {
  it("renders orders and delegates details and filters", () => {
    const onSelect = vi.fn();
    const onQueryChange = vi.fn();
    render(
      <SalesOrdersRegister rows={[order]} pageRows={[order]} query="" status="all" sort="date"
        loading={false} canApproveOrder onQueryChange={onQueryChange} onStatusChange={vi.fn()}
        onSortChange={vi.fn()} onExport={vi.fn()} onPageChange={vi.fn()} page={1} totalPages={1}
        totalItems={1} pageSize={5} onSelect={onSelect} onProcess={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByText("SO-001")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm order" })).toBeTruthy();
    fireEvent.click(screen.getByRole("row", { name: /SO-001/ }));
    expect(onSelect).toHaveBeenCalledWith(order);
    fireEvent.change(screen.getByPlaceholderText("Search by order # or customer..."), { target: { value: "Kifaru" } });
    expect(onQueryChange).toHaveBeenCalledWith("Kifaru");
  });

  it("does not expose the confirm action to a user without approval permission", () => {
    render(
      <SalesOrdersRegister rows={[order]} pageRows={[order]} query="" status="all" sort="date"
        loading={false} canApproveOrder={false} onQueryChange={vi.fn()} onStatusChange={vi.fn()}
        onSortChange={vi.fn()} onExport={vi.fn()} onPageChange={vi.fn()} page={1} totalPages={1}
        totalItems={1} pageSize={5} onSelect={vi.fn()} onProcess={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "Confirm order" })).toBeNull();
  });
});
