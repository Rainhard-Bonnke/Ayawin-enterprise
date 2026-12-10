import { z } from "zod";

const date = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");
const employee = z.string().trim().min(1, "Select an employee.");
const profileField = z.enum(["department", "job_title", "email", "phone"]);

export const hrClaimSchema = z.object({
  employee_id: employee,
  claim_date: date,
  description: z.string().trim().min(1, "Enter a description.").max(1000),
  category: z.string().trim().min(1, "Enter a category.").max(80),
  currency_code: z.string().trim().regex(/^[A-Za-z]{3}$/, "Enter a three-letter currency code."),
  total_amount: z.string().trim().regex(/^\d{1,16}\.\d{2}$/, "Enter an amount with exactly two decimal places.").refine((value) => Number(value) > 0, "Amount must be greater than zero."),
});

export const hrProfileChangeSchema = z.object({ employee_id: employee, field_name: profileField, new_value: z.string().trim().min(1, "Enter the requested value.").max(500) });

export const hrLeaveRuleSchema = z.object({
  leave_type_id: z.string().min(1, "Select a leave type."),
  payroll_deduction_percent: z.string().regex(/^\d{1,3}(?:\.\d{1,2})?$/).refine((value) => Number(value) >= 0 && Number(value) <= 100, "Enter a percentage from 0 to 100."),
  minimum_balance_days: z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/).refine((value) => Number(value) >= 0, "Enter a non-negative balance."),
  effective_from: date,
  paid_leave_requires_balance: z.boolean(),
});

export const hrFutureChangeSchema = z.object({ employee_id: employee, field_name: profileField, new_value: z.string().trim().min(1, "Enter the new value.").max(500), effective_date: date });

export const hrRetentionPolicySchema = z.object({
  policy_name: z.string().trim().min(1, "Enter a policy name.").max(180),
  data_type: z.enum(["employee_documents", "employee_dependants", "employee_claims", "profile_change_requests", "attendance"]),
  retention_days: z.string().regex(/^[1-9]\d{0,8}$/, "Enter a positive whole number of days."),
  archival_required: z.boolean(),
});

export type HrClaimValues = z.infer<typeof hrClaimSchema>;
export type HrProfileChangeValues = z.infer<typeof hrProfileChangeSchema>;
export type HrLeaveRuleValues = z.infer<typeof hrLeaveRuleSchema>;
export type HrFutureChangeValues = z.infer<typeof hrFutureChangeSchema>;
export type HrRetentionPolicyValues = z.infer<typeof hrRetentionPolicySchema>;
