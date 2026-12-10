// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinanceReportLine } from "@/lib/api-types";
import { BalanceSheetTable } from "./BalanceSheetTable";

const lines: FinanceReportLine[] = [
  { account_code: "1000", account_name: "Cash at bank", account_type: "asset", balance: 125000 },
  { account_code: "3000", account_name: "Retained earnings", account_type: "equity", balance: 90000 },
];

describe("BalanceSheetTable", () => {
  afterEach(cleanup);

  it("renders account identifiers, types, and balances", () => {
    render(<BalanceSheetTable lines={lines} />);
    expect(screen.getByText("1000 · Cash at bank")).toBeDefined();
    expect(screen.getByText("asset")).toBeDefined();
    expect(screen.getByText("equity")).toBeDefined();
    expect(screen.getByText("KES 125,000")).toBeDefined();
  });

  it("shows the empty period message", () => {
    render(<BalanceSheetTable lines={[]} />);
    expect(screen.getByText("No balance sheet data for this period.")).toBeDefined();
  });
});
