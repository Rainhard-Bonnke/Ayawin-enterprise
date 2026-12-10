import { z } from "zod";

const validDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");

export const withholdingCategorySchema = z.object({
  code: z.string().trim().min(1, "Enter a category code.").max(40),
  name: z.string().trim().min(1, "Enter a category name.").max(180),
  residency: z.enum(["resident", "non_resident"]),
  rate: z.string().trim().regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,5})?$/, "Enter a rate from 0 to 100 with up to five decimal places.").refine((value) => Number(value) <= 100, "Rate cannot exceed 100%.").refine((value) => Number(value) > 0, "Rate must be greater than zero."),
  taxable_basis: z.enum(["net_before_vat", "gross_including_vat"]),
  effective_from: validDate,
  effective_to: z.union([validDate, z.literal("")]),
  remittance_working_days: z.string().regex(/^(?:[1-9]|[12]\d|30)$/, "Enter between 1 and 30 working days."),
  liability_account_id: z.string().min(1, "Choose the WHT liability account."),
}).superRefine((value, context) => {
  if (value.effective_to && value.effective_to < value.effective_from) {
    context.addIssue({ code: "custom", path: ["effective_to"], message: "Effective to must be on or after effective from." });
  }
});

export const withholdingRemittanceSchema = z.object({
  obligation_ids: z.array(z.string().min(1)).min(1, "Select at least one outstanding obligation."),
  remittance_date: validDate,
  payment_reference: z.string().trim().min(1, "Enter the payment reference.").max(100),
  bank_account_id: z.string().min(1, "Choose a bank or cash account."),
});

export type WithholdingCategoryFormValues = z.infer<typeof withholdingCategorySchema>;
export type WithholdingRemittanceFormValues = z.infer<typeof withholdingRemittanceSchema>;
