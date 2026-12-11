// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BadDebtWriteoffPanel } from "./BadDebtWriteoffPanel";

const { badDebtWriteoffs, receivablesAging, chartOfAccounts, createBadDebtWriteoff } = vi.hoisted(() => ({
  badDebtWriteoffs: vi.fn(),
  receivablesAging: vi.fn(),
  chartOfAccounts: vi.fn(),
  createBadDebtWriteoff: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    token: "access-token",
    user: { permissions: ["sales.view", "sales.create"] },
  }),
}));

vi.mock("@/lib/api-v1", () => ({
  v1Api: {
    master: { chartOfAccounts },
    sales: { badDebtWriteoffs, receivablesAging, createBadDebtWriteoff },
  },
}));

describe("BadDebtWriteoffPanel", () => {
  beforeEach(() => {
    badDebtWriteoffs.mockReset().mockResolvedValue([]);
    receivablesAging.mockReset().mockResolvedValue({
      rows: [{
        id: "invoice-1",
        invoice_no: "INV-1",
        customer_name: "Example Customer",
        outstanding: 125,
      }],
    });
    chartOfAccounts.mockReset().mockResolvedValue([
      { id: "ar-1", account_code: "1200", account_name: "Accounts receivable", account_type: "asset", is_active: true, is_postable: true },
      { id: "expense-1", account_code: "6100", account_name: "Bad debt expense", account_type: "expense", is_active: true, is_postable: true },
    ]);
    createBadDebtWriteoff.mockReset().mockResolvedValue({ id: "writeoff-1" });
  });

  it("submits an invoice write-off with the expense and AR control accounts", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <BadDebtWriteoffPanel />
      </QueryClientProvider>,
    );

    await screen.findByText("No bad-debt write-offs submitted.");
    fireEvent.change(screen.getByLabelText("Open invoice"), { target: { value: "invoice-1" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Unrecoverable balance" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));

    await waitFor(() => {
      expect(createBadDebtWriteoff).toHaveBeenCalledWith("access-token", {
        invoice_id: "invoice-1",
        debit_account_id: "expense-1",
        credit_account_id: "ar-1",
        amount: 125,
        reference_no: "",
        description: "Unrecoverable balance",
      });
    });
    client.clear();
  });
});
