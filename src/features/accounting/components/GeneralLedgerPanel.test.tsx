// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GeneralLedgerPanel } from "./GeneralLedgerPanel";

describe("GeneralLedgerPanel", () => {
  afterEach(cleanup);

  it("shows journal lines and delegates URL filter changes", () => {
    const onQueryChange = vi.fn();
    const onSortChange = vi.fn();
    render(<GeneralLedgerPanel
      rows={[{ d: "2026-11-01", a: "4000", desc: "Cash sale", db: 0, cr: 1200 }]}
      query=""
      sort="date"
      page={1}
      totalPages={1}
      totalRows={1}
      pageSize={5}
      onQueryChange={onQueryChange}
      onSortChange={onSortChange}
      onPageChange={vi.fn()}
    />);

    expect(screen.getByText("Cash sale")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search journal entries..."), { target: { value: "sale" } });
    expect(onQueryChange).toHaveBeenCalledWith("sale");
  });

  it("explains an empty filtered journal", () => {
    render(<GeneralLedgerPanel
      rows={[]}
      query="absent"
      sort="date"
      page={1}
      totalPages={1}
      totalRows={0}
      pageSize={5}
      onQueryChange={vi.fn()}
      onSortChange={vi.fn()}
      onPageChange={vi.fn()}
    />);

    expect(screen.getByText(/no journal entries match your filters/i)).toBeTruthy();
  });
});
