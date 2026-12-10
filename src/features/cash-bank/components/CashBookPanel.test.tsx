// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CashBookPanel } from "./CashBookPanel";

const defaults = {
  startDate: "2026-11-01",
  endDate: "2026-11-18",
  accountId: "all",
  accounts: [{ id: "acc-1", account_code: "1110", account_name: "Main bank", currency_code: "KES", opening_balance: 0 }],
  lines: [],
  loading: false,
  error: null,
  selectedAccount: null,
  onStartDateChange: vi.fn(),
  onEndDateChange: vi.fn(),
  onAccountChange: vi.fn(),
};

describe("CashBookPanel", () => {
  afterEach(cleanup);

  it("delegates date and account filters and shows the empty state", () => {
    const onStartDateChange = vi.fn();
    const onAccountChange = vi.fn();
    render(<CashBookPanel {...defaults} onStartDateChange={onStartDateChange} onAccountChange={onAccountChange} />);

    expect(screen.getByText(/no posted cash or bank journal lines/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-02" } });
    fireEvent.change(screen.getByLabelText("Cash or bank account"), { target: { value: "acc-1" } });
    expect(onStartDateChange).toHaveBeenCalledWith("2026-11-02");
    expect(onAccountChange).toHaveBeenCalledWith("acc-1");
  });

  it("shows query errors and loading state", () => {
    const { rerender } = render(<CashBookPanel {...defaults} loading error={null} />);
    expect(screen.getByText(/loading cash book/i)).toBeTruthy();
    rerender(<CashBookPanel {...defaults} loading={false} error={new Error("Cash book unavailable")} />);
    expect(screen.getByText("Cash book unavailable")).toBeTruthy();
  });
});
