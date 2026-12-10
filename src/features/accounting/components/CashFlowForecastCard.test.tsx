// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CashFlowForecastCard } from "./CashFlowForecastCard";

describe("CashFlowForecastCard", () => {
  it("shows the supplied forecast values", () => {
    render(<CashFlowForecastCard forecast={[{ label: "Next week", value: 12500 }]} />);

    expect(screen.getByText("Next week")).toBeTruthy();
    expect(screen.getByText("KES 12,500")).toBeTruthy();
  });

  it("explains when no cash forecast is available", () => {
    render(<CashFlowForecastCard forecast={[]} />);

    expect(screen.getByText(/unavailable until bank balances and due movements are connected/i)).toBeTruthy();
  });
});
