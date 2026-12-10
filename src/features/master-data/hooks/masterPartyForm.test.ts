import { describe, expect, it } from "vitest";
import { buildMasterPartyPayload, masterPartyFormSchema } from "./masterPartyForm";

describe("master party form rules", () => {
  it("requires a valid KRA PIN and Kenyan phone and exact-cent credit limit", () => {
    const result = masterPartyFormSchema.safeParse({
      name: "  Green Shop  ",
      kra_pin: "not-a-pin",
      email: "shop@example.test",
      contact: "555",
      location: "Nairobi",
      credit_limit: "100.001",
    });
    expect(result.success).toBe(false);
  });

  it("maps customer and supplier forms to their existing API contracts", () => {
    const form = {
      name: "Green Shop",
      kra_pin: "A123456789B",
      email: "shop@example.test",
      contact: "0712345678",
      location: "Nairobi",
      credit_limit: "1250.50",
    };
    expect(buildMasterPartyPayload("customer", form)).toEqual({
      customer_code: "A123456789B",
      name: "Green Shop",
      tax_id: "A123456789B",
      email: "shop@example.test",
      phone: "0712345678",
      city: "Nairobi",
      credit_limit: 1250.5,
    });
    expect(buildMasterPartyPayload("supplier", form)).toEqual({
      vendor_code: "A123456789B",
      name: "Green Shop",
      tax_id: "A123456789B",
      contact_name: "0712345678",
      email: "shop@example.test",
      phone: "0712345678",
      credit_limit: 1250.5,
    });
  });
});
