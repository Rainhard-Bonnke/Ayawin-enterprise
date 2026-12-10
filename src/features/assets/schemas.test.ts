import { describe, expect, it } from "vitest";
import { assetFormSchema, assetDisposalSchema } from "./schemas";

describe("fixed asset schemas", () => {
  it("accepts a complete asset using exact money strings", () => {
    expect(assetFormSchema.safeParse({
      asset_code: "AST-001", name: "Delivery van", category: "Vehicles", acquisition_date: "2026-10-01",
      acquisition_cost: "2500000.00", residual_value: "250000.00", useful_life_months: "60",
      location: "Nairobi", serial_number: "VIN-123", notes: "Company vehicle",
    }).success).toBe(true);
  });

  it("rejects malformed money, invalid acquisition dates, and non-positive useful life", () => {
    const valid = { asset_code: "AST-001", name: "Van", category: "Vehicles", acquisition_date: "2026-10-01", acquisition_cost: "2500.00", residual_value: "0.00", useful_life_months: "60", location: "", serial_number: "", notes: "" };
    expect(assetFormSchema.safeParse({ ...valid, acquisition_cost: "2500.001" }).success).toBe(false);
    expect(assetFormSchema.safeParse({ ...valid, acquisition_date: "2026-02-30" }).success).toBe(false);
    expect(assetFormSchema.safeParse({ ...valid, useful_life_months: "0" }).success).toBe(false);
  });

  it("validates disposal proceeds and requires a reason for a write-off", () => {
    const valid = { disposal_date: "2026-11-14", disposal_value: "5000.00", disposal_type: "sale", reason: "Vehicle sale" };
    expect(assetDisposalSchema.safeParse(valid).success).toBe(true);
    expect(assetDisposalSchema.safeParse({ ...valid, disposal_type: "write_off", reason: "" }).success).toBe(false);
    expect(assetDisposalSchema.safeParse({ ...valid, disposal_value: "-1.00" }).success).toBe(false);
  });
});
