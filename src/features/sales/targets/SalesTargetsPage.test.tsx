// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SalesTargetsPage } from "./SalesTargetsPage";

const { salesRepresentatives, salesPerformance, saveSalesTarget, createCommissionPlan } =
  vi.hoisted(() => ({
    salesRepresentatives: vi.fn(),
    salesPerformance: vi.fn(),
    saveSalesTarget: vi.fn(),
    createCommissionPlan: vi.fn(),
  }));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    token: "access-token",
    user: { permissions: ["sales.view", "sales.target.manage"] },
  }),
}));

vi.mock("@/lib/api-v1", () => ({
  v1Api: {
    crm: {
      salesRepresentatives,
      saveSalesTarget,
      createCommissionPlan,
    },
    reports: { salesPerformance },
  },
}));

describe("SalesTargetsPage", () => {
  beforeEach(() => {
    salesRepresentatives.mockReset().mockResolvedValue([
      { id: "rep-1", full_name: "Amina Example", username: "amina" },
    ]);
    salesPerformance.mockReset().mockResolvedValue({ rows: [] });
    saveSalesTarget.mockReset().mockResolvedValue({ id: "target-1" });
    createCommissionPlan.mockReset().mockResolvedValue({ id: "plan-1" });
  });

  it("uses query signals and refreshes performance after saving a validated target", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <SalesTargetsPage />
      </QueryClientProvider>,
    );

    await screen.findByRole("option", { name: "Amina Example" });
    expect(salesRepresentatives).toHaveBeenCalledWith(
      "access-token",
      expect.any(AbortSignal),
    );

    fireEvent.change(screen.getByLabelText("Representative"), {
      target: { value: "rep-1" },
    });
    fireEvent.change(screen.getByLabelText("Target amount (KES)"), {
      target: { value: "12500.00" },
    });
    fireEvent.change(screen.getByLabelText("Period start"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Period end"), {
      target: { value: "2026-11-30" },
    });
    const readsBeforeSave = salesPerformance.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Save target" }));

    await waitFor(() => {
      expect(saveSalesTarget).toHaveBeenCalledWith("access-token", {
        sales_rep_id: "rep-1",
        period_start: "2026-11-01",
        period_end: "2026-11-30",
        target_amount: 12500,
      });
    });
    await waitFor(() =>
      expect(salesPerformance.mock.calls.length).toBeGreaterThan(readsBeforeSave),
    );
    client.clear();
  });
});
