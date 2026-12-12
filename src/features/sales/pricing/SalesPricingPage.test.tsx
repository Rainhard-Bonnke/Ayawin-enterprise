// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SalesPricingPage } from "./SalesPricingPage";

const { listPromotions, createPromotion } = vi.hoisted(() => ({
  listPromotions: vi.fn(),
  createPromotion: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ token: "access-token" }),
}));

vi.mock("@/lib/api-v1", () => ({
  v1Api: {
    promotions: {
      list: listPromotions,
      create: createPromotion,
    },
  },
}));

describe("SalesPricingPage", () => {
  beforeEach(() => {
    listPromotions.mockReset().mockResolvedValue([]);
    createPromotion.mockReset().mockResolvedValue({ id: "promotion-1" });
  });

  it("loads promotions and invalidates the register after a validated create", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <SalesPricingPage />
      </QueryClientProvider>,
    );

    await screen.findByText("No promotions.");
    fireEvent.change(screen.getByLabelText("Code", { selector: "#promotion-code" }), { target: { value: "NOVEMBER" } });
    fireEvent.change(screen.getByLabelText("Name", { selector: "#promotion-name" }), { target: { value: "November offer" } });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "amount" } });
    fireEvent.change(screen.getByLabelText("Value"), { target: { value: "15.50" } });
    fireEvent.change(screen.getByLabelText("Effective from", { selector: "#promotion-from" }), {
      target: { value: "2026-11-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create promotion" }));

    await waitFor(() => {
      expect(createPromotion).toHaveBeenCalledWith("access-token", {
        code: "NOVEMBER",
        name: "November offer",
        type: "amount",
        value: 15.5,
        effective_from: "2026-11-01",
        effective_to: null,
        usage_limit: null,
        customer_group: null,
        status: "pending",
      });
    });
    await waitFor(() => expect(listPromotions).toHaveBeenCalledTimes(2));
    client.clear();
  });
});
