// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PettyCashReplenishmentPanel } from "./PettyCashReplenishmentPanel";

const { pettyCashReplenishments, chartOfAccounts, createPettyCashReplenishment } = vi.hoisted(() => ({
  pettyCashReplenishments: vi.fn(),
  chartOfAccounts: vi.fn(),
  createPettyCashReplenishment: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    token: "access-token",
    user: { permissions: ["finance.view", "finance.create"] },
  }),
}));

vi.mock("@/lib/api-v1", () => ({
  v1Api: {
    master: { chartOfAccounts },
    finance: { pettyCashReplenishments, createPettyCashReplenishment },
  },
}));

describe("PettyCashReplenishmentPanel", () => {
  beforeEach(() => {
    pettyCashReplenishments.mockReset().mockResolvedValue([]);
    chartOfAccounts.mockReset().mockResolvedValue([
      { id: "fund-1", account_code: "1110", account_name: "Petty cash", account_type: "asset", is_active: true, is_postable: true },
      { id: "bank-1", account_code: "1100", account_name: "Main bank", account_type: "asset", is_active: true, is_postable: true },
    ]);
    createPettyCashReplenishment.mockReset().mockResolvedValue({ id: "replenishment-1" });
  });

  it("submits a transfer between separate cash and bank accounts for approval", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <PettyCashReplenishmentPanel />
      </QueryClientProvider>,
    );

    await screen.findByText("No petty-cash replenishments submitted.");
    fireEvent.change(screen.getByLabelText("Petty-cash fund account"), { target: { value: "fund-1" } });
    fireEvent.change(screen.getByLabelText("Source cash or bank account"), { target: { value: "bank-1" } });
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "800" } });
    fireEvent.change(screen.getByLabelText("Reference"), { target: { value: "PC-1" } });
    fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: "Monthly float" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));

    await waitFor(() => {
      expect(createPettyCashReplenishment).toHaveBeenCalledWith("access-token", {
        petty_cash_account_id: "fund-1",
        source_account_id: "bank-1",
        amount: 800,
        reference_no: "PC-1",
        description: "Monthly float",
      });
    });
    client.clear();
  });
});
