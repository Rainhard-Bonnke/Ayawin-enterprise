// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FiscalYearSetupPanel } from "./FiscalYearSetupPanel";

describe("FiscalYearSetupPanel", () => {
  afterEach(cleanup);

  it("delegates fiscal year field edits and creation", () => {
    const onYearLabelChange = vi.fn();
    const onCreate = vi.fn();
    render(<FiscalYearSetupPanel
      yearLabel="FY 2026"
      yearStart="2026-01-01"
      yearEnd="2026-12-31"
      creating={false}
      onYearLabelChange={onYearLabelChange}
      onYearStartChange={vi.fn()}
      onYearEndChange={vi.fn()}
      onCreate={onCreate}
    />);

    fireEvent.change(screen.getByLabelText("Year label"), { target: { value: "FY 2027" } });
    fireEvent.click(screen.getByRole("button", { name: "Create year" }));
    expect(onYearLabelChange).toHaveBeenCalledWith("FY 2027");
    expect(onCreate).toHaveBeenCalledOnce();
  });
});
