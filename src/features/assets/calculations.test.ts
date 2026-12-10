import { describe, expect, it } from "vitest";
import { monthlyDepreciation } from "./calculations";

describe("monthlyDepreciation", () => {
  it("uses straight-line cost less residual value", () => {
    expect(monthlyDepreciation({ acquisition_cost: 1200, residual_value: 200, useful_life_months: 10 })).toBe(100);
  });

  it("guards against negative or zero inputs", () => {
    expect(monthlyDepreciation({ acquisition_cost: 100, residual_value: 200, useful_life_months: 0 })).toBe(0);
  });
});
