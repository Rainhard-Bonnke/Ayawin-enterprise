// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GoodsReceiptsTable } from "./GoodsReceiptsTable";

describe("GoodsReceiptsTable", () => {
  it("shows posted receipt references, dates, and statuses", () => {
    render(
      <GoodsReceiptsTable
        receipts={[
          {
            id: "grn-1",
            grn_number: "GRN-2026-0100",
            po_number: "PO-100",
            receipt_date: "2026-11-12",
            status: "Posted",
          },
        ]}
      />,
    );

    const row = screen.getByRole("row", { name: /GRN-2026-0100/ });
    expect(row.textContent).toContain("PO-100");
    expect(row.textContent).toContain("12/11/2026");
    expect(row.textContent).toContain("Posted");
  });

  it("shows an empty state when no receipts are posted", () => {
    render(<GoodsReceiptsTable receipts={[]} />);
    expect(screen.queryByText("No goods receipts posted yet.")).not.toBeNull();
  });
});
