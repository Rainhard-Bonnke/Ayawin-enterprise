// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackendInvoice } from "@/lib/api-types";
import { InvoicesRegister } from "./InvoicesRegister";

afterEach(cleanup);

const invoice: BackendInvoice = {
  id: "INV-001", internalId: "internal-1", date: "2026-11-01", due: "2026-11-30",
  customer: "Kifaru Traders", kraPin: "P000000000A", etr: "ETR-001", etimsStatus: "accepted",
  subtotal: 1000, excise: 0, vat: 160, total: 1160, status: "Sent",
};

describe("InvoicesRegister", () => {
  it("shows invoice details and delegates row selection and search", () => {
    const onSelect = vi.fn();
    const onQueryChange = vi.fn();
    render(
      <InvoicesRegister
        query="" sort="date" rows={[invoice]} pageRows={[invoice]} loading={false}
        page={1} totalPages={1} totalItems={1} pageSize={5}
        onQueryChange={onQueryChange} onSortChange={vi.fn()} onPageChange={vi.fn()} onSelect={onSelect}
      />,
    );
    expect(screen.getByText("INV-001")).toBeTruthy();
    expect(screen.getByText("KES 1,160")).toBeTruthy();
    fireEvent.click(screen.getByRole("row", { name: /INV-001/ }));
    expect(onSelect).toHaveBeenCalledWith(invoice);
    fireEvent.change(screen.getByPlaceholderText("Invoice # or customer..."), { target: { value: "Kifaru" } });
    expect(onQueryChange).toHaveBeenCalledWith("Kifaru");
  });

  it("shows loading and empty register states", () => {
    const { rerender } = render(
      <InvoicesRegister query="" sort="date" rows={[]} pageRows={[]} loading page={1} totalPages={1} totalItems={0} pageSize={5}
        onQueryChange={vi.fn()} onSortChange={vi.fn()} onPageChange={vi.fn()} onSelect={vi.fn()} />,
    );
    expect(screen.getByText("Loading your latest invoices…")).toBeTruthy();
    rerender(
      <InvoicesRegister query="" sort="date" rows={[]} pageRows={[]} loading={false} page={1} totalPages={1} totalItems={0} pageSize={5}
        onQueryChange={vi.fn()} onSortChange={vi.fn()} onPageChange={vi.fn()} onSelect={vi.fn()} />,
    );
    expect(screen.getByText("No invoices yet. Click New Invoice to create one.")).toBeTruthy();
  });
});
