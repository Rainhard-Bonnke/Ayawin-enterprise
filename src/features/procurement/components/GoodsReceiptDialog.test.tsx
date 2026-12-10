// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoodsReceiptDialog } from "./GoodsReceiptDialog";
import type { ReceivingLine } from "../types";

const line: ReceivingLine = {
  po_line_id: "po-line-1",
  item_id: "item-1",
  item_code: "SODA-001",
  item_name: "Sparkling Soda",
  ordered_quantity: 24,
  received_before: 4,
  remaining_quantity: 20,
  unit_cost: 62.5,
  lot_tracking_enabled: true,
  expiry_tracking_enabled: true,
  receive_quantity: "20",
  batch_no: "LOT-1",
  expiry_date: "2027-01-31",
  inspection_status: "accept",
  inspection_reason: "",
};

describe("GoodsReceiptDialog", () => {
  it("renders the outstanding PO line and delegates quantity edits", () => {
    const onLineChange = vi.fn();
    render(
      <GoodsReceiptDialog
        open
        orderNumber="PO-100"
        lines={[line]}
        receivedDate="2026-11-15"
        notes=""
        saving={false}
        onOpenChange={vi.fn()}
        onLineChange={onLineChange}
        onReceivedDateChange={vi.fn()}
        onNotesChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Receive purchase order PO-100" })).toBeTruthy();
    expect(screen.getByText("Sparkling Soda")).toBeTruthy();
    expect(screen.getByLabelText("Receive quantity SODA-001")).toHaveProperty("value", "20");
    fireEvent.change(screen.getByLabelText("Receive quantity SODA-001"), {
      target: { value: "12" },
    });
    expect(onLineChange).toHaveBeenCalledWith("po-line-1", { receive_quantity: "12" });
  });

  it("disables submission while the goods receipt is posting", () => {
    render(
      <GoodsReceiptDialog
        open
        orderNumber="PO-100"
        lines={[line]}
        receivedDate="2026-11-15"
        notes=""
        saving
        onOpenChange={vi.fn()}
        onLineChange={vi.fn()}
        onReceivedDateChange={vi.fn()}
        onNotesChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect((screen.getByRole("button", { name: "Posting GRN…" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
