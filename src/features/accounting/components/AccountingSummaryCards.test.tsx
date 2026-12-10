// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountingSummaryCards } from "./AccountingSummaryCards";

describe("AccountingSummaryCards", () => {
  afterEach(cleanup);

  it("summarizes period totals and journal entry count", () => {
    render(<AccountingSummaryCards revenue={1000} expenses={400} net={600} journalEntries={3} />);
    expect(screen.getByText("Revenue (period)")).toBeTruthy();
    expect(screen.getByText("Net Result")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });
});
