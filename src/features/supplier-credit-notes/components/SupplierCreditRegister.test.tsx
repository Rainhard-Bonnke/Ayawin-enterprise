// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SupplierCreditRegister, type SupplierCreditRow } from "./SupplierCreditRegister";

const credit = (id: string, createdBy: string, status = "draft"): SupplierCreditRow => ({
  id,
  credit_note_no: `SCN-${id}`,
  status,
  created_by: createdBy,
  amount: 1200,
  vendor_name: "Lakeview Distributors",
  supplier_invoice_no: "INV-778",
  disposition_no: "RET-201",
  bill_numbers: "BILL-91",
  inventory_claim_amount: 1000,
  vat_amount: 160,
  refund_amount: 500,
  unapplied_amount: 660,
  received_date: "2026-11-15",
});

describe("SupplierCreditRegister", () => {
  afterEach(cleanup);

  it("enforces maker-checker actions and delegates posting/cancellation", async () => {
    const user = userEvent.setup();
    const onPost = vi.fn();
    const onCancel = vi.fn();
    render(
      <SupplierCreditRegister
        credits={[credit("1", "maker"), credit("2", "other"), credit("3", "maker", "posted")]}
        loading={false}
        saving={false}
        userId="maker"
        isAdmin={false}
        canApprove
        onPost={onPost}
        onCancel={onCancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Post credit" }));
    expect(onPost).toHaveBeenCalledWith(expect.objectContaining({ id: "2" }));
    await user.click(screen.getByRole("button", { name: "Cancel draft" }));
    expect(onCancel).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
    expect(screen.getAllByText("Lakeview Distributors")).toHaveLength(3);
    expect(screen.getAllByText("INV-778")).toHaveLength(3);
  });

  it("shows loading and empty states and gives admins approval access", async () => {
    const user = userEvent.setup();
    const onPost = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
      <SupplierCreditRegister
        credits={[]}
        loading
        saving={false}
        userId="admin"
        isAdmin
        canApprove
        onPost={onPost}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText("Loading supplier credit notes...")).toBeDefined();
    rerender(
      <SupplierCreditRegister
        credits={[]}
        loading={false}
        saving={false}
        userId="admin"
        isAdmin
        canApprove
        onPost={onPost}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText("No supplier return credits have been recorded.")).toBeDefined();
    rerender(
      <SupplierCreditRegister
        credits={[credit("4", "maker")]}
        loading={false}
        saving={false}
        userId="admin"
        isAdmin
        canApprove
        onPost={onPost}
        onCancel={onCancel}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Post credit" }));
    expect(onPost).toHaveBeenCalledWith(expect.objectContaining({ id: "4" }));
  });
});
