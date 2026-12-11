// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PurchaseOrdersTable, type ProcurementOrderRow } from "./PurchaseOrdersTable";

const order: ProcurementOrderRow = {
  id: "PO-100",
  internal_id: "po-internal-100",
  date: "2026-11-15",
  supplier: "Ayawin Beverages Ltd",
  warehouse: "Nairobi Main",
  items: 3,
  total: 15200,
  status: "Sent",
};

describe("PurchaseOrdersTable", () => {
  it("renders purchase order details and delegates receiving", () => {
    const onReceive = vi.fn();
    render(
      <PurchaseOrdersTable
        orders={[order]}
        loading={false}
        page={1}
        totalPages={1}
        totalItems={1}
        pageSize={5}
        onPageChange={vi.fn()}
        onReceive={onReceive}
        query=""
        onQueryChange={vi.fn()}
        status="all"
        onStatusChange={vi.fn()}
        sort="date"
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("row", { name: /PO-100/ }).textContent).toContain("Ayawin Beverages Ltd");
    fireEvent.click(screen.getByRole("button", { name: "Receive" }));
    expect(onReceive).toHaveBeenCalledWith(order);
  });

  it("shows distinct loading and empty states", () => {
    const props = {
      orders: [],
      page: 1,
      totalPages: 1,
      totalItems: 0,
      pageSize: 5,
      onPageChange: vi.fn(),
      onReceive: vi.fn(),
      query: "",
      onQueryChange: vi.fn(),
      status: "all",
      onStatusChange: vi.fn(),
      sort: "date",
      onSortChange: vi.fn(),
    };
    const { rerender } = render(<PurchaseOrdersTable {...props} loading />);
    expect(screen.queryByText("Loading purchase orders...")).not.toBeNull();

    rerender(<PurchaseOrdersTable {...props} loading={false} />);
    expect(screen.queryByText("No purchase orders match your filters.")).not.toBeNull();
  });

  it("does not allow a pending purchase order to be approved or received outside the inbox", () => {
    const pendingOrder = { ...order, status: "Pending Approval" as const };
    render(
      <PurchaseOrdersTable
        orders={[pendingOrder]}
        loading={false}
        page={1}
        totalPages={1}
        totalItems={1}
        pageSize={5}
        onPageChange={vi.fn()}
        onReceive={vi.fn()}
        query=""
        onQueryChange={vi.fn()}
        status="all"
        onStatusChange={vi.fn()}
        sort="date"
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Receive" }).at(-1)?.hasAttribute("disabled")).toBe(true);
  });
});
