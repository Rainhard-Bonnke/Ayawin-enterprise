// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VatReturnsPanel } from "./VatReturnsPanel";

describe("VatReturnsPanel", () => {
  afterEach(cleanup);

  it("shows the empty state and delegates preparation", () => {
    const onPrepare = vi.fn();
    render(<VatReturnsPanel returns={[]} onPrepare={onPrepare} onApprove={vi.fn()} onLock={vi.fn()} />);

    expect(screen.getByText(/no vat returns have been prepared/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /prepare return/i }));
    expect(onPrepare).toHaveBeenCalledOnce();
  });

  it("shows return status and delegates approve and lock", () => {
    const onApprove = vi.fn();
    const onLock = vi.fn();
    render(<VatReturnsPanel
      returns={[{ id: "vat-1", return_no: "VAT-2026-01", period_name: "January", status: "draft" }]}
      onPrepare={vi.fn()}
      onApprove={onApprove}
      onLock={onLock}
    />);

    expect(screen.getByText("VAT-2026-01")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(onApprove).toHaveBeenCalledWith("vat-1");
    expect(onLock).toHaveBeenCalledWith("vat-1");
  });
});
