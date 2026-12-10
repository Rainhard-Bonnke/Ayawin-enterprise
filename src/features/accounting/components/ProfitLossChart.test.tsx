// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ProfitLossChart } from "./ProfitLossChart";

describe("ProfitLossChart", () => {
  beforeAll(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("identifies the period comparison represented by the chart", () => {
    render(<ProfitLossChart data={[]} />);
    expect(screen.getByText(/profit & loss/i)).toBeTruthy();
    expect(screen.getByText(/last 5 months/i)).toBeTruthy();
  });
});
