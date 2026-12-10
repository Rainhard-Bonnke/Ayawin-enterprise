import { z } from "zod";
import { moneyStringSchema } from "@/schemas/common";

const calendarDateSchema = z.string().refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date");

export const expenseClaimSchema = z.object({
  claim_date: calendarDateSchema,
  category_id: z.string().min(1, "Choose an expense category"),
  description: z.string().trim().min(1, "Enter a claim description").max(500),
  line_description: z.string().trim().min(1, "Enter an expense line description").max(300),
  amount: moneyStringSchema,
  cost_centre: z.string().trim().max(100),
});

export const expenseReimbursementSchema = z.object({
  payment_date: calendarDateSchema,
  payment_reference: z.string().trim().min(1, "Enter a payment reference").max(120),
  bank_account_id: z.string().min(1, "Choose a cash or bank account"),
});

export type ExpenseClaimFormValues = z.infer<typeof expenseClaimSchema>;
export type ExpenseReimbursementFormValues = z.infer<typeof expenseReimbursementSchema>;
