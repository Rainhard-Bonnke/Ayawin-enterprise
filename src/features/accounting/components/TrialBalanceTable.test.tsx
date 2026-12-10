// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinanceWorkspace } from "@/lib/api-types";
import { TrialBalanceTable } from "./TrialBalanceTable";

const trialBalance: FinanceWorkspace["trialBalance"] = {
  lines: [
    { account_code: "1000", account_name: "Cash at bank", period_debit: 125000, period_credit: 0 },
    { account_code: "3000", account_name: "Retained earnings", period_debit: 0, period_credit: 125000 },
  ],
  totals: { period_debit: 125000, period_credit: 125000 },
};

describe("TrialBalanceTable", () => {
  afterEach(cleanup);

  it("renders account lines and balanced totals", () => {
    render(<TrialBalanceTable trialBalance={trialBalance} />);
    expect(screen.getByText("Cash at bank")).toBeDefined();
    expect(screen.getByText("Retained earnings")).toBeDefined();
    expect(screen.getByText("Trial balance totals")).toBeDefined();
    expect(screen.getByText(/KES 125,000.*debit/)).toBeDefined();
    expect(screen.getAllByText("KES 125,000")).toHaveLength(2);
  });

  it("shows an empty state for a period without account balances", () => {
    render(
      <TrialBalanceTable
        trialBalance={{ lines: [], totals: { period_debit: 0, period_credit: 0 } }}
      />,
    );
    expect(screen.getByText("No trial balance data for this period.")).toBeDefined();
  });
});
