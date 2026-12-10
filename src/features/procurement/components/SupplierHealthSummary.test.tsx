// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { BackendSupplier } from "@/lib/api-types";
import { SupplierHealthSummary } from "./SupplierHealthSummary";

const supplier = (id: number): BackendSupplier => ({
  id,
  name: `Supplier ${id}`,
  kra_pin: `P00${id}0000A`,
  credit_limit: 100_000,
  balance: 25_000,
  payment_terms: "30 days",
});

describe("SupplierHealthSummary", () => {
  afterEach(cleanup);

  it("shows up to three suppliers with terms and credit balances", () => {
    render(<SupplierHealthSummary suppliers={[supplier(1), supplier(2), supplier(3), supplier(4)]} loading={false} />);
    expect(screen.getByText("Supplier 1")).toBeDefined();
    expect(screen.getByText("Supplier 3")).toBeDefined();
    expect(screen.queryByText("Supplier 4")).toBeNull();
    expect(screen.getByText("P0010000A")).toBeDefined();
    expect(screen.getAllByText("30 days")).toHaveLength(3);
  });

  it("distinguishes loading from an empty supplier list", () => {
    const { rerender } = render(<SupplierHealthSummary suppliers={[]} loading />);
    expect(screen.getByText("Loading suppliers...")).toBeDefined();
    rerender(<SupplierHealthSummary suppliers={[]} loading={false} />);
    expect(screen.getByText("No suppliers available.")).toBeDefined();
  });
});
