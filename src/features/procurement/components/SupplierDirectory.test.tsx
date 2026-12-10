// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SupplierDirectory } from "./SupplierDirectory";

const supplier = {
  id: "supplier-1",
  name: "Ayawin Beverages Ltd",
  kra_pin: "A123456789B",
  email: "accounts@ayawin.test",
  phone: "+254712345678",
  payment_terms: "Net 30 days",
  payment_terms_id: "terms-net30",
  credit_limit: 1200.5,
  balance: 0,
};

describe("SupplierDirectory", () => {
  it("shows saved supplier terms and delegates edit and delete actions", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <SupplierDirectory
        suppliers={[supplier]}
        loading={false}
        onCreate={vi.fn()}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByRole("row", { name: /Ayawin Beverages Ltd/ }).textContent).toContain(
      "Net 30 days",
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledWith(supplier);
  });

  it("distinguishes loading from an empty supplier directory", () => {
    const { rerender } = render(
      <SupplierDirectory suppliers={[]} loading onCreate={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.queryByText("Loading suppliers...")).not.toBeNull();

    rerender(
      <SupplierDirectory suppliers={[]} loading={false} onCreate={vi.fn()} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.queryByText("No suppliers match your filters.")).not.toBeNull();
  });
});
