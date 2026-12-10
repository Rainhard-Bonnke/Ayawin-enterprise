import { describe, expect, it } from "vitest";
import { crmActivitySchema, crmLeadSchema, crmOpportunitySchema, crmQuoteConversionSchema, crmQuoteSchema } from "./schemas";

describe("CRM lead schema", () => {
  it("accepts valid optional Kenyan contact and exact money input", () => {
    expect(crmLeadSchema.parse({
      company_name: "  Nairobi Retailers  ",
      contact_name: "Amina",
      email: "amina@example.test",
      phone: "+254712345678",
      source: "Referral",
      estimated_value: "1200.00",
    })).toEqual({
      company_name: "Nairobi Retailers",
      contact_name: "Amina",
      email: "amina@example.test",
      phone: "+254712345678",
      source: "Referral",
      estimated_value: "1200.00",
    });
  });

  it.each([
    { phone: "0712345678x", estimated_value: "" },
    { phone: "", estimated_value: "12.5" },
  ])("rejects malformed phone or money fields", (fields) => {
    expect(crmLeadSchema.safeParse({ company_name: "Prospect", ...fields }).success).toBe(false);
  });

  it("validates opportunity amounts using exact KES precision", () => {
    const base = { name: "Retail expansion", customer_id: "", lead_id: "", amount: "" };
    expect(crmOpportunitySchema.safeParse({ ...base, amount: "12500.00" }).success).toBe(true);
    expect(crmOpportunitySchema.safeParse({ ...base, amount: "12500.001" }).success).toBe(false);
    expect(crmOpportunitySchema.safeParse({ ...base, name: " " }).success).toBe(false);
  });

  it("requires an activity subject and caps notes", () => {
    expect(crmActivitySchema.safeParse({ lead_id: "", subject: "Call", description: "Follow up" }).success).toBe(true);
    expect(crmActivitySchema.safeParse({ lead_id: "", subject: " ", description: "" }).success).toBe(false);
    expect(crmActivitySchema.safeParse({ lead_id: "", subject: "Call", description: "n".repeat(2001) }).success).toBe(false);
  });

  it("validates quote customer, item, quantity scale, discount range, and optional date", () => {
    const base = { customer_id: "c1", opportunity_id: "", item_id: "i1", quantity: "1.2345", discount_percent: "0", valid_until: "" };
    expect(crmQuoteSchema.safeParse(base).success).toBe(true);
    expect(crmQuoteSchema.safeParse({ ...base, quantity: "0" }).success).toBe(false);
    expect(crmQuoteSchema.safeParse({ ...base, quantity: "1.12345" }).success).toBe(false);
    expect(crmQuoteSchema.safeParse({ ...base, discount_percent: "100.01" }).success).toBe(false);
    expect(crmQuoteSchema.safeParse({ ...base, valid_until: "2026-02-30" }).success).toBe(false);
    expect(crmQuoteSchema.safeParse({ ...base, item_id: "" }).success).toBe(false);
  });

  it("requires a warehouse and valid required delivery date for quote conversion", () => {
    expect(crmQuoteConversionSchema.safeParse({ warehouse_id: "w1", required_date: "2026-11-15" }).success).toBe(true);
    expect(crmQuoteConversionSchema.safeParse({ warehouse_id: "", required_date: "2026-11-15" }).success).toBe(false);
    expect(crmQuoteConversionSchema.safeParse({ warehouse_id: "w1", required_date: "2026-02-30" }).success).toBe(false);
  });
});
