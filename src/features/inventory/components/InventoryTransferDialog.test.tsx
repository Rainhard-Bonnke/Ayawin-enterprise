// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InventoryTransferDialog, type InventoryTransferForm } from "./InventoryTransferDialog";

const form: InventoryTransferForm = {
  from_warehouse_id: "1",
  to_warehouse_id: "2",
  item_id: "item-1",
  quantity: "4",
  notes: "Rebalance stock",
};

const warehouses = [
  { id: 1, name: "Nairobi" },
  { id: 2, name: "Mombasa" },
];
const items = [{ id: "item-1", item_code: "SODA-1", name: "Orange Soda" }];

describe("InventoryTransferDialog", () => {
  it("shows selected transfer values and delegates edits and actions", () => {
    const onFieldChange = vi.fn();
    const onOpenChange = vi.fn();
    const onSubmit = vi.fn();
    render(
      <InventoryTransferDialog
        open
        form={form}
        warehouses={warehouses}
        items={items}
        saving={false}
        onOpenChange={onOpenChange}
        onFieldChange={onFieldChange}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText("Warehouse transfer")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "From warehouse" }).textContent).toContain(
      "Nairobi",
    );
    expect(screen.getByRole("combobox", { name: "To warehouse" }).textContent).toContain(
      "Mombasa",
    );
    expect(screen.getByRole("combobox", { name: "Transfer item" }).textContent).toContain(
      "Orange Soda",
    );
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "2.5" } });
    fireEvent.change(screen.getByLabelText("Notes (optional)"), {
      target: { value: "Move to branch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onFieldChange).toHaveBeenNthCalledWith(1, "quantity", "2.5");
    expect(onFieldChange).toHaveBeenNthCalledWith(2, "notes", "Move to branch");
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("disables submit while the transfer is saving", () => {
    render(
      <InventoryTransferDialog
        open
        form={form}
        warehouses={warehouses}
        items={items}
        saving
        onOpenChange={vi.fn()}
        onFieldChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Posting…" })).toHaveProperty("disabled", true);
  });
});
