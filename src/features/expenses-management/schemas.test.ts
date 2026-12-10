import { describe, expect, it } from "vitest";
import { expenseClaimSchema, expenseReimbursementSchema } from "./schemas";

describe("expense forms", () => {
  it("accepts an exact-money claim with valid date and category", () => {
    expect(expenseClaimSchema.safeParse({
      claim_date: "2026-11-14",
      category_id: "travel",
      description: "Customer delivery visit",
      line_description: "Taxi fare",
      amount: "1250.00",
      cost_centre: "Nairobi Sales",
    }).success).toBe(true);
  });

  it.each([
    { amount: "1250.001" },
    { claim_date: "2026-02-30" },
    { category_id: "" },
  ])("rejects invalid expense claim data", (override) => {
    expect(expenseClaimSchema.safeParse({
      claim_date: "2026-11-14",
      category_id: "travel",
      description: "Customer delivery visit",
      line_description: "Taxi fare",
      amount: "1250.00",
      cost_centre: "",
      ...override,
    }).success).toBe(false);
  });

  it("validates the payment fields before reimbursement is posted", () => {
    const valid = { payment_date: "2026-11-14", payment_reference: "MPESA-123", bank_account_id: "bank-1" };
    expect(expenseReimbursementSchema.safeParse(valid).success).toBe(true);
    expect(expenseReimbursementSchema.safeParse({ ...valid, payment_reference: " " }).success).toBe(false);
    expect(expenseReimbursementSchema.safeParse({ ...valid, bank_account_id: "" }).success).toBe(false);
  });
});
