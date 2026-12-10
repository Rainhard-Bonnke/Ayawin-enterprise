// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AssetSummaryCards } from "./AssetSummaryCards";

describe("AssetSummaryCards", () => {
  afterEach(cleanup);

  it("shows active count, acquisition value, and estimated monthly depreciation", () => {
    render(<AssetSummaryCards activeCount={4} disposedCount={1} grossValue="KES 2,400,000" monthlyCharge="KES 40,000" />);
    expect(screen.getByText("Registered assets")).toBeTruthy();
    expect(screen.getByText("KES 2,400,000")).toBeTruthy();
    expect(screen.getByText("KES 40,000")).toBeTruthy();
  });
});
