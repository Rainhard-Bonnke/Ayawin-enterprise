// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PeriodCloseChecklistCard } from "./PeriodCloseChecklistCard";

describe("PeriodCloseChecklistCard", () => {
  afterEach(cleanup);

  it("shows loading while period controls are checked", () => {
    render(<PeriodCloseChecklistCard loading checklist={null} />);

    expect(screen.getByText(/checking period controls/i)).toBeTruthy();
  });

  it("shows blocked checks and formats trial balance differences", () => {
    render(<PeriodCloseChecklistCard loading={false} checklist={{
      ready_to_close: false,
      checks: [
        { code: "trial_balance_difference", label: "Trial balance difference", count: 1, amount: 250, blocked: true },
        { code: "unposted_journals", label: "Unposted journals", count: 2, blocked: true },
      ],
    }} />);

    expect(screen.getByText(/resolve the listed exceptions/i)).toBeTruthy();
    expect(screen.getByText(/KES 250/)).toBeTruthy();
    expect(screen.getAllByRole("listitem")[1].textContent).toContain("2");
  });

  it("shows the ready message for a clear checklist", () => {
    render(<PeriodCloseChecklistCard loading={false} checklist={{ ready_to_close: true, checks: [] }} />);

    expect(screen.getByText(/all required finance checks are clear/i)).toBeTruthy();
  });
});
