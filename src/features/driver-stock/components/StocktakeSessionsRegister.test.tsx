// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FleetStocktake } from "@/lib/api-v1";
import { StocktakeSessionsRegister } from "./StocktakeSessionsRegister";

const base = {
  loading: false,
  saving: false,
  canCount: true,
  canApprove: true,
  onOpen: vi.fn(),
  onRecount: vi.fn(),
};

const count = (id: string, status: FleetStocktake["status"]): FleetStocktake => ({
  id,
  count_no: `ST-${id}`,
  title: "Physical count",
  status,
  location_name: "Westlands warehouse",
  line_count: 4,
  variance_count: 1,
  created_at: "2026-11-10T09:30:00.000Z",
});

describe("StocktakeSessionsRegister", () => {
  afterEach(cleanup);

  it("shows stocktake state and delegates actions only when allowed", async () => {
    const user = userEvent.setup();
    render(
      <StocktakeSessionsRegister
        {...base}
        counts={[count("1", "counting"), count("2", "submitted"), count("3", "recount_required")]}
      />,
    );
    expect(screen.getByText("Hidden until submitted")).toBeDefined();
    const submittedRow = screen.getByText("ST-2").closest("tr");
    expect(submittedRow).not.toBeNull();
    expect(within(submittedRow as HTMLElement).getByText("1")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Enter count" }));
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("button", { name: "Start recount" }));
    expect(base.onOpen).toHaveBeenNthCalledWith(1, expect.objectContaining({ id: "1" }));
    expect(base.onOpen).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: "2" }));
    expect(base.onRecount).toHaveBeenCalledWith(expect.objectContaining({ id: "3" }));
  });

  it("keeps approval actions hidden and shows loading and empty states", () => {
    const { rerender } = render(
      <StocktakeSessionsRegister
        {...base}
        canCount={false}
        canApprove={false}
        loading
        counts={[count("1", "submitted")]}
      />,
    );
    expect(screen.getByText("Loading stock counts…")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Review" })).toBeNull();
    rerender(
      <StocktakeSessionsRegister {...base} canCount={false} canApprove={false} counts={[]} />,
    );
    expect(screen.getByText("No stock counts yet. Start a count for a warehouse or a driver vehicle.")).toBeDefined();
  });
});
