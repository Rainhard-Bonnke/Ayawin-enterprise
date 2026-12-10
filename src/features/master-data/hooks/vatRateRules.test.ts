import { describe, expect, it } from "vitest";
import { validateVatRateVersion } from "@/features/master-data/hooks/vatRateRules";

describe("validateVatRateVersion", () => {
  it("accepts a configured nonzero VAT code and decimal percentage", () => {
    expect(
      validateVatRateVersion({ hasToken: true, code: "VAT16", rate: "16.25", effectiveFrom: "2026-11-15" }),
    ).toBeNull();
  });

  it.each([
    [{ hasToken: false, code: "VAT16", rate: "16", effectiveFrom: "2026-11-15" }, "Enter a VAT rate from 0 to 100 and its effective date."],
    [{ hasToken: true, code: "", rate: "16", effectiveFrom: "2026-11-15" }, "Enter a VAT rate from 0 to 100 and its effective date."],
    [{ hasToken: true, code: "VAT16", rate: "101", effectiveFrom: "2026-11-15" }, "Enter a VAT rate from 0 to 100 and its effective date."],
    [{ hasToken: true, code: "VAT16", rate: "NaN", effectiveFrom: "2026-11-15" }, "Enter a VAT rate from 0 to 100 and its effective date."],
    [{ hasToken: true, code: "VAT0", rate: "1", effectiveFrom: "2026-11-15" }, "The zero-rate tax code must remain 0%. Use a standard VAT tax code for another rate."],
    [{ hasToken: true, code: "VAT16", rate: "16", effectiveFrom: "" }, "Enter a VAT rate from 0 to 100 and its effective date."],
  ])("rejects invalid inputs with the existing validation message", (input, message) => {
    expect(validateVatRateVersion(input)).toBe(message);
  });
});
