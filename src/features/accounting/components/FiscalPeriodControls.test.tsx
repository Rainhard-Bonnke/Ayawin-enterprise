// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FiscalPeriodControls } from "./FiscalPeriodControls";

describe("FiscalPeriodControls", () => {
  afterEach(cleanup);

  it("updates selected period and close reason", () => {
    const onPeriodChange = vi.fn();
    const onReasonChange = vi.fn();
    render(<FiscalPeriodControls
      periods={[{ id: "period-1", name: "FY 2026", status: "open" }]}
      periodId="period-1"
      closeReason=""
      closing={false}
      loadingChecklist={false}
      canClose={false}
      onPeriodChange={onPeriodChange}
      onReasonChange={onReasonChange}
      onClose={vi.fn()}
    />);

    fireEvent.change(screen.getByLabelText("Period close reason"), { target: { value: "Reviewed" } });
    expect(onReasonChange).toHaveBeenCalledWith("Reviewed");
    expect(screen.getByRole("button", { name: "Close period" }).hasAttribute("disabled")).toBe(true);
  });
});
