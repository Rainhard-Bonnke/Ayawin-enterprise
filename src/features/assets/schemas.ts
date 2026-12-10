import { z } from "zod";
import { moneyStringSchema } from "@/schemas/common";

const validIsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date").refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Enter a real calendar date");

export const assetFormSchema = z.object({
  asset_code: z.string().trim().min(1, "Asset code is required").max(60),
  name: z.string().trim().min(1, "Asset name is required").max(200),
  category: z.string().trim().min(1, "Category is required").max(100),
  acquisition_date: validIsoDate,
  acquisition_cost: moneyStringSchema,
  residual_value: moneyStringSchema,
  useful_life_months: z.string().regex(/^[1-9]\d{0,2}$/, "Useful life must be 1 to 999 months"),
  location: z.string().trim().max(200),
  serial_number: z.string().trim().max(120),
  notes: z.string().trim().max(1000),
}).refine((values) => Number(values.residual_value) <= Number(values.acquisition_cost), {
  path: ["residual_value"], message: "Residual value cannot exceed acquisition cost",
});

export const assetDisposalSchema = z.object({
  disposal_date: validIsoDate,
  disposal_value: moneyStringSchema,
  disposal_type: z.enum(["sale", "scrap", "write_off", "transfer"]),
  reason: z.string().trim().max(1000),
}).refine((values) => values.disposal_type === "sale" || values.reason.length > 0, {
  path: ["reason"], message: "Enter a reason for this disposal type",
});

export const depreciationRunSchema = z.object({
  period_start: validIsoDate,
  period_end: validIsoDate,
}).refine((period) => period.period_start <= period.period_end, {
  path: ["period_end"], message: "Period end cannot be before period start",
});

export type AssetFormValues = z.infer<typeof assetFormSchema>;
export type AssetDisposalValues = z.infer<typeof assetDisposalSchema>;
export type DepreciationRunValues = z.infer<typeof depreciationRunSchema>;
