// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinancePeriodCloseChecklist } from "@/lib/api-v1";
import { FinancialCloseReadiness } from "./FinancialCloseReadiness";

const checklist: FinancePeriodCloseChecklist = {
  period_id: "period-1",
  period_name: "November 2026",
  start_date: "2026-11-01",
  end_date: "2026-11-30",
  status: "open",
  ready_to_close: false,
  blockers: [{ code: "unposted_journals", label: "Unposted journals", count: 2 }],
  checks: [
    { code: "trial_balance_difference", label: "Trial balance difference", count: 0, blocked: false },
    { code: "unposted_journals", label: "Unposted journals", count: 2, blocked: true },
  ],
};

describe("FinancialCloseReadiness", () => {
  afterEach(cleanup);

  it("shows actual VAT status and close checklist counts", () => {
    render(
      <FinancialCloseReadiness
        checklist={checklist}
        checklistLoading={false}
        vatReturn={{ status: "approved", filing_status: "working_paper_only" }}
        vatLoading={false}
      />,
    );
    expect(screen.getByText("Trial balance")).toBeDefined();
    expect(screen.getByText("Balanced")).toBeDefined();
    expect(screen.getByText("Approved · working paper only")).toBeDefined();
    expect(screen.getByText("1 blocking check")).toBeDefined();
    expect(screen.getByText("1/2 checks clear")).toBeDefined();
    expect(screen.queryByText("8/10 complete")).toBeNull();
  });

  it("distinguishes loading and missing records from a locked VAT return", () => {
    const { rerender } = render(
      <FinancialCloseReadiness checklist={null} checklistLoading vatReturn={null} vatLoading />,
    );
    expect(screen.getAllByText("Checking…")).toHaveLength(2);
    expect(screen.getByText("Loading…")).toBeDefined();
    rerender(
      <FinancialCloseReadiness
        checklist={null}
        checklistLoading={false}
        vatReturn={{ status: "locked", filing_status: "working_paper_only" }}
        vatLoading={false}
      />,
    );
    expect(screen.getByText("No checklist available for this period.")).toBeDefined();
    expect(screen.getByText("Locked · working paper only")).toBeDefined();
    expect(screen.queryByText("Filed")).toBeNull();
  });
});
