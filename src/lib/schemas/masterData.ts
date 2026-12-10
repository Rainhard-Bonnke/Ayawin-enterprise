import { z } from "zod";

const validCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const vatRateVersionSchema = z
  .object({
    code: z.string().trim(),
    rate: z.string().trim().regex(/^(?:0|[1-9]\d*)(?:\.\d{1,5})?$/, "Enter a VAT rate from 0 to 100 and its effective date."),
    effective_from: z.string(),
  })
  .superRefine((value, context) => {
    const rate = Number(value.rate);
    if (!value.code || !value.effective_from || !Number.isFinite(rate) || rate < 0 || rate > 100) {
      context.addIssue({
        code: "custom",
        path: [!value.code ? "code" : !value.effective_from ? "effective_from" : "rate"],
        message: "Enter a VAT rate from 0 to 100 and its effective date.",
      });
    }
    if (value.effective_from && !validCalendarDate(value.effective_from)) {
      context.addIssue({ code: "custom", path: ["effective_from"], message: "Enter a valid effective date." });
    }
    if (value.code === "VAT0" && rate !== 0) {
      context.addIssue({
        code: "custom",
        path: ["rate"],
        message: "The zero-rate tax code must remain 0%. Use a standard VAT tax code for another rate.",
      });
    }
  });

export type VatRateVersionFormValues = z.infer<typeof vatRateVersionSchema>;
