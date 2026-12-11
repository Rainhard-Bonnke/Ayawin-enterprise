// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SupplierPaymentsTable } from "./SupplierPaymentsTable";

const payment = {
  id: "payment-1",
  payment_no: "PAY-2026-0042",
  vendor_name: "Kiboko Distributors",
  payment_date: "2026-11-15",
  reference_no: "MPESA-42",
  status: "draft",
  amount: 12500,
  journal_no: null,
  approval_history: [{
    document_type: "finance.supplier_payment_batch",
    status: "approved",
    actions: [{ action: "approve", actorId: "approver-1" }],
  }],
};

afterEach(cleanup);

describe("SupplierPaymentsTable", () => {
  it("renders payment details and delegates posting to an authorised user", () => {
    const onPost = vi.fn();
    render(<SupplierPaymentsTable payments={[payment]} canApprove onPost={onPost} />);

    const row = screen.getByRole("row", { name: /PAY-2026-0042/ });
    expect(row.textContent).toContain("Kiboko Distributors");
    expect(row.textContent).toContain("2026-11-15");
    expect(row.textContent).toContain("MPESA-42");
    expect(row.textContent).toContain("KES 12,500");
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    expect(onPost).toHaveBeenCalledWith(payment);
  });

  it("does not offer posting to a user without approval permission", () => {
    render(<SupplierPaymentsTable payments={[payment]} canApprove={false} onPost={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Post" })).toBeNull();
  });

  it("shows a timeline and blocks posting while an approval is pending", () => {
    const pendingPayment = {
      ...payment,
      payment_method: "cheque",
      approval_history: [
        {
          document_type: "finance.supplier_payment_batch",
          status: "approved",
          actions: [{ action: "approve", actorId: "user-2" }],
        },
        {
          document_type: "finance.cheque_issue",
          status: "pending",
          actions: [],
        },
      ],
    };
    render(<SupplierPaymentsTable payments={[pendingPayment]} canApprove onPost={vi.fn()} />);
    expect(screen.getByText(/pending approval/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Post" })).toBeNull();
    fireEvent.click(screen.getAllByText("Approval timeline")[1]);
    expect(screen.getByText("finance.cheque_issue · pending")).toBeTruthy();
  });

  it("uses the latest request when a rejected payment is resubmitted", () => {
    const resubmittedPayment = {
      ...payment,
      approval_history: [
        {
          document_type: "finance.supplier_payment_batch",
          status: "rejected",
          actions: [{ action: "reject", actorId: "user-2" }],
        },
        {
          document_type: "finance.supplier_payment_batch",
          status: "approved",
          actions: [{ action: "approve", actorId: "user-3" }],
        },
      ],
    };
    render(<SupplierPaymentsTable payments={[resubmittedPayment]} canApprove onPost={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Post" })).toBeTruthy();
  });

  it("shows loading and empty payment-register states", () => {
    const { rerender } = render(<SupplierPaymentsTable payments={[]} loading onPost={vi.fn()} />);
    expect(screen.getByText("Loading supplier payments…")).toBeTruthy();
    rerender(<SupplierPaymentsTable payments={[]} onPost={vi.fn()} />);
    expect(screen.getByText("No supplier payments recorded.")).toBeTruthy();
  });
});
