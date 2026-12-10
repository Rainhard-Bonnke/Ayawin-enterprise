import { describe, expect, it } from "vitest";
import { vatRateVersionSchema } from "@/lib/schemas/masterData";

describe("vatRateVersionSchema", () => {
  it("accepts a configured percentage with a real effective date", () => {
    expect(
      vatRateVersionSchema.safeParse({ code: "VAT16", rate: "17.5", effective_from: "2026-12-01" })
        .success,
    ).toBe(true);
  });

  it.each([
    [{ code: "VAT16", rate: "101", effective_from: "2026-12-01" }, "Enter a VAT rate from 0 to 100 and its effective date."],
    [{ code: "VAT0", rate: "1", effective_from: "2026-12-01" }, "The zero-rate tax code must remain 0%. Use a standard VAT tax code for another rate."],
    [{ code: "VAT16", rate: "17", effective_from: "2026-02-30" }, "Enter a valid effective date."],
    [{ code: "", rate: "17", effective_from: "2026-12-01" }, "Enter a VAT rate from 0 to 100 and its effective date."],
  ])("rejects invalid VAT versions without changing configured rates", (input, message) => {
    const result = vatRateVersionSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe(message);
  });
});
