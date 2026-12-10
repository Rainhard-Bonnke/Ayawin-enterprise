import { z } from "zod";
import { moneyStringSchema } from "@/schemas/common";

const calendarDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");

export const salesTargetSchema = z.object({
  sales_rep_id: z.string().min(1, "Select a sales representative."),
  period_start: calendarDate,
  period_end: calendarDate,
  target_amount: moneyStringSchema.refine((value) => Number(value) > 0, "Target must be greater than zero."),
}).superRefine((value, context) => {
  if (value.period_end < value.period_start) {
    context.addIssue({ code: "custom", path: ["period_end"], message: "Target period end cannot be before its start." });
  }
});

export const commissionPlanSchema = z.object({
  code: z.string().trim().min(1, "Enter a plan code.").max(40),
  name: z.string().trim().min(1, "Enter a plan name.").max(180),
  rate_percent: z.string().trim().regex(/^\d{1,3}(?:\.\d{1,6})?$/, "Enter a percentage with up to six decimal places.").refine((value) => Number(value) <= 100, "Rate cannot exceed 100%."),
  effective_from: calendarDate,
  effective_to: z.union([calendarDate, z.literal("")]),
}).superRefine((value, context) => {
  if (value.effective_to && value.effective_to < value.effective_from) {
    context.addIssue({ code: "custom", path: ["effective_to"], message: "Effective to must be on or after effective from." });
  }
});

export type SalesTargetFormValues = z.infer<typeof salesTargetSchema>;
export type CommissionPlanFormValues = z.infer<typeof commissionPlanSchema>;
