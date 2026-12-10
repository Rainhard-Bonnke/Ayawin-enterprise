// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackendMasterItem } from "@/lib/api-types";
import { InvoiceCreateDialog, type InvoiceDraftForm } from "./InvoiceCreateDialog";

afterEach(cleanup);

const item: BackendMasterItem = {
  id: "i1", item_code: "SODA-1", name: "Orange Soda", standard_cost: 35,
  reorder_point: 0, lot_tracking_enabled: false, is_stock_item: true, is_active: true,
};

describe("InvoiceCreateDialog", () => {
  it("delegates line changes and disables posting while tax preview is loading", () => {
    const onFormChange = vi.fn();
    render(
      <InvoiceCreateDialog open form={{ customer_id: "c1", invoice_date: "2026-11-01", due_date: "2026-11-30", lines: [{ item_id: "", quantity: "1", unit_price: "" }] }}
        customers={[{ id: "c1", name: "Kifaru Traders", kra_pin: "P123", credit_limit: 0, balance: 0 }]}
        items={[item]}
        subtotal={0} taxAmount={0} totalAmount={0} taxLoading taxReady={false} saving={false} onOpenChange={vi.fn()}
        onFormChange={onFormChange} onSubmit={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add line" }));
    const updateForm = onFormChange.mock.calls[0][0];
    expect(typeof updateForm).toBe("function");
    expect((updateForm as (previous: InvoiceDraftForm) => InvoiceDraftForm)({ customer_id: "c1", invoice_date: "2026-11-01", due_date: "2026-11-30", lines: [{ item_id: "", quantity: "1", unit_price: "" }] }).lines).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Create & post invoice" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Calculating tax…")).toBeTruthy();
  });

  it("requires customer and product setup before allowing creation", () => {
    render(
      <InvoiceCreateDialog open form={{ customer_id: "", invoice_date: "2026-11-01", due_date: "2026-11-30", lines: [] }}
        customers={[]} items={[]} subtotal={0} taxAmount={0} totalAmount={0} taxLoading={false} taxReady={false} saving={false}
        onOpenChange={vi.fn()} onFormChange={vi.fn()} onSubmit={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: "Create & post invoice" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Add customers (CRM) and products (Master Data) before creating invoices.")).toBeTruthy();
  });
});
