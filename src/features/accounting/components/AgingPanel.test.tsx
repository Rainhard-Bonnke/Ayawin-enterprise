// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AgingPanel } from "./AgingPanel";

describe("AgingPanel", () => {
  afterEach(cleanup);

  it("shows the live receivables and payables empty state", () => {
    render(<AgingPanel rows={[]} />);
    expect(screen.getByText(/no live receivables and payables aging data/i)).toBeTruthy();
  });

  it("shows each aging bucket", () => {
    render(<AgingPanel rows={[{ bucket: "Current", ar: 1200, ap: 500 }]} />);
    expect(screen.getByText("Current")).toBeTruthy();
    expect(screen.getByText("KES 1,200")).toBeTruthy();
    expect(screen.getByText("KES 500")).toBeTruthy();
  });
});
