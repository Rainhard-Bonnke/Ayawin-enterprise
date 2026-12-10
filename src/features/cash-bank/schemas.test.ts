import { describe, expect, it } from "vitest";
import { cashBankAccountSchema } from "./schemas";

const validAccount = { account_code: "1110", account_name: "Main operating account", currency_code: "KES", is_active: true, is_postable: true };

describe("cash and bank account schema", () => {
  it("accepts a valid ledger account", () => {
    expect(cashBankAccountSchema.safeParse(validAccount).success).toBe(true);
  });

  it("rejects non-cash ledger codes, missing names, and malformed currency codes", () => {
    expect(cashBankAccountSchema.safeParse({ ...validAccount, account_code: "1210" }).success).toBe(false);
    expect(cashBankAccountSchema.safeParse({ ...validAccount, account_name: "  " }).success).toBe(false);
    expect(cashBankAccountSchema.safeParse({ ...validAccount, currency_code: "KES1" }).success).toBe(false);
  });
});
