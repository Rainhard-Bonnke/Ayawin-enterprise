// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SalesAnalytics } from "@/lib/api-types";
import { SalesAnalyticsPanel } from "./SalesAnalyticsPanel";

const analytics: SalesAnalytics = {
  orders_by_status: [{ status: "confirmed", count: 3, total: 125000 }],
  invoices_by_status: [{ status: "unpaid", count: 2, total: 48000 }],
  pipeline_forecast: 75000,
};

describe("SalesAnalyticsPanel", () => {
  afterEach(cleanup);

  it("renders order, invoice, and weighted pipeline analytics", () => {
    render(<SalesAnalyticsPanel analytics={analytics} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText("confirmed")).toBeDefined();
    expect(screen.getByText(/3 orders · KES 125,000/)).toBeDefined();
    expect(screen.getByText("unpaid")).toBeDefined();
    expect(screen.getByText("Weighted pipeline")).toBeDefined();
  });

  it("shows loading, retryable error, and empty analytics states", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(
      <SalesAnalyticsPanel analytics={null} loading error={null} onRetry={onRetry} />,
    );
    expect(screen.getByText("Loading sales analytics…")).toBeDefined();
    rerender(
      <SalesAnalyticsPanel analytics={null} loading={false} error="Report unavailable" onRetry={onRetry} />,
    );
    expect(screen.getByText("Report unavailable")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(
      <SalesAnalyticsPanel
        analytics={{ orders_by_status: [], invoices_by_status: [], pipeline_forecast: 0 }}
        loading={false}
        error={null}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("No order activity available.")).toBeDefined();
    expect(screen.getByText("No invoice exposure available.")).toBeDefined();
  });
});
