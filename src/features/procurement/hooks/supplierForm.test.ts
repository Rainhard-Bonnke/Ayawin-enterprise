import { describe, expect, it } from "vitest";
import { buildProcurementSupplierPayload, procurementSupplierSchema } from "./supplierForm";

describe("procurement supplier form", () => {
  it("rejects invalid PINs, phones, email addresses, and credit precision", () => {
    const result = procurementSupplierSchema.safeParse({
      name: "Acme",
      kra_pin: "invalid",
      contact: "Accounts",
      email: "not-an-email",
      phone: "555",
      payment_terms_id: "terms-net30",
      credit_limit: "100.001",
    });
    expect(result.success).toBe(false);
  });

  it("maps validated values to the vendor API fields and persists payment terms by id", () => {
    const values = {
      name: " Acme Beverages ",
      kra_pin: "A123456789B",
      contact: " Accounts ",
      email: "accounts@example.test",
      phone: "+254712345678",
      payment_terms_id: "terms-net30",
      credit_limit: "1200.50",
    };
    expect(buildProcurementSupplierPayload(values)).toEqual({
      vendor_code: "A123456789B",
      name: "Acme Beverages",
      tax_id: "A123456789B",
      contact_name: "Accounts",
      email: "accounts@example.test",
      phone: "+254712345678",
      payment_terms_id: "terms-net30",
      credit_limit: 1200.5,
    });
  });
});
