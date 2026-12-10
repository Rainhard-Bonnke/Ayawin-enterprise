import { z } from "zod";
import { kenyanPhoneSchema, moneyStringSchema, quantitySchema } from "@/schemas/common";

const optionalKenyanPhone = z.string().trim().refine(
  (value) => value.length === 0 || kenyanPhoneSchema.safeParse(value).success,
  "Enter a valid Kenyan phone number",
);

const optionalMoney = z.string().trim().refine(
  (value) => value.length === 0 || moneyStringSchema.safeParse(value).success,
  "Enter an amount with exactly two decimal places",
);

export const crmLeadSchema = z.object({
  company_name: z.string().trim().min(1, "Enter a lead or organization name").max(160),
  contact_name: z.string().trim().max(160).optional().default(""),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address")]).optional().default(""),
  phone: optionalKenyanPhone.optional().default(""),
  source: z.string().trim().max(120).optional().default(""),
  estimated_value: optionalMoney.optional().default(""),
});

const optionalKesAmount = z.string().trim().refine(
  (value) => value.length === 0 || moneyStringSchema.safeParse(value).success,
  "Enter an amount with exactly two decimal places",
);

export const crmOpportunitySchema = z.object({
  name: z.string().trim().min(1, "Enter an opportunity name").max(160),
  customer_id: z.string(),
  lead_id: z.string(),
  amount: optionalKesAmount,
});

export const crmActivitySchema = z.object({
  lead_id: z.string(),
  subject: z.string().trim().min(1, "Enter an activity subject").max(160),
  description: z.string().trim().max(2000),
});

const calendarDate = z.string().refine((value) => {
  if (!value) return true;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date");

export const crmQuoteSchema = z.object({
  customer_id: z.string().min(1, "Select a customer"),
  opportunity_id: z.string(),
  item_id: z.string().min(1, "Select an item"),
  quantity: quantitySchema.refine((value) => Number(value) > 0, "Quantity must be greater than zero"),
  discount_percent: z.string().regex(/^(?:100(?:\.0{1,2})?|(?:[0-9]{1,2})(?:\.[0-9]{1,2})?)$/, "Enter a discount from 0 to 100 with up to two decimal places"),
  valid_until: calendarDate,
});

export const crmQuoteConversionSchema = z.object({
  warehouse_id: z.string().min(1, "Choose a warehouse"),
  required_date: z.string().min(1, "Choose a required delivery date").refine((value) => calendarDate.safeParse(value).success, "Enter a valid calendar date"),
});

export type CrmLeadFormInput = z.input<typeof crmLeadSchema>;
export type CrmLeadFormValues = z.output<typeof crmLeadSchema>;
export type CrmOpportunityFormValues = z.infer<typeof crmOpportunitySchema>;
export type CrmActivityFormValues = z.infer<typeof crmActivitySchema>;
export type CrmQuoteFormValues = z.infer<typeof crmQuoteSchema>;
export type CrmQuoteConversionFormValues = z.infer<typeof crmQuoteConversionSchema>;
