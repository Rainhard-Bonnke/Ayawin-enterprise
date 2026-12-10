// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaterialRequisitionsRegister, type MaterialRequisitionRow } from "./MaterialRequisitionsRegister";

afterEach(cleanup);

const baseRow: MaterialRequisitionRow = {
  id: "request-1",
  request_no: "MR-2026-00001",
  requested_by: "maker-1",
  requester_name: "Warehouse maker",
  created_at: "2026-11-17T08:00:00.000Z",
  purpose: "Event stock",
  requesting_department: "Events",
  warehouse_name: "Main warehouse",
  required_date: "2026-11-20",
  line_count: 1,
  requested_units: 8,
  issued_units: 0,
  status: "draft",
};

describe("MaterialRequisitionsRegister", () => {
  it("shows owner submit and independent approver actions", () => {
    const onSubmit = vi.fn();
    const onReview = vi.fn();
    const { rerender } = render(
      <MaterialRequisitionsRegister
        rows={[baseRow]}
        userId="maker-1"
        canCreate
        canApprove={false}
        loading={false}
        onSubmit={onSubmit}
        onReview={onReview}
      />,
    );

    expect(screen.getByText("MR-2026-00001")).toBeTruthy();
    expect(screen.getByText("Event stock")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledWith("request-1");
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();

    rerender(
      <MaterialRequisitionsRegister
        rows={[baseRow]}
        userId="maker-1"
        canCreate={false}
        canApprove={false}
        loading={false}
        onSubmit={onSubmit}
        onReview={onReview}
      />,
    );
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();

    rerender(
      <MaterialRequisitionsRegister
        rows={[{ ...baseRow, status: "submitted", requested_by: "maker-1" }]}
        userId="reviewer-1"
        canCreate={false}
        canApprove
        loading={false}
        onSubmit={onSubmit}
        onReview={onReview}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(onReview).toHaveBeenNthCalledWith(1, "request-1", "approve");
    expect(onReview).toHaveBeenNthCalledWith(2, "request-1", "reject");
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
  });

  it("shows loading and empty states", () => {
    const props = {
      rows: [] as MaterialRequisitionRow[],
      userId: "reviewer-1",
      canCreate: false,
      canApprove: false,
      onSubmit: vi.fn(),
      onReview: vi.fn(),
    };
    const { rerender } = render(<MaterialRequisitionsRegister {...props} loading />);
    expect(screen.getByText("Loading requisitions...")).toBeTruthy();
    rerender(<MaterialRequisitionsRegister {...props} loading={false} />);
    expect(screen.getByText(/No material requisitions yet/)).toBeTruthy();
  });
});
