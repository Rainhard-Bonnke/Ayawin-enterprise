import { z } from "zod";
import { moneyStringSchema } from "@/schemas/common";

const isoDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Use a valid calendar date.");
const salesLineSchema = z.object({
  item_id: z.string().min(1, "Select an item."),
  quantity: z.number().finite().positive("Quantity must be greater than zero."),
  unit_price: z.number().finite().min(0, "Unit price cannot be negative."),
});

export const invoiceSchema = z
  .object({
    customer_id: z.string().min(1, "Select a customer."),
    invoice_date: isoDate,
    due_date: isoDate,
    lines: z.array(salesLineSchema).min(1, "Add at least one invoice line."),
  })
  .superRefine((invoice, context) => {
    if (invoice.due_date < invoice.invoice_date) {
      context.addIssue({
        code: "custom",
        path: ["due_date"],
        message: "The due date cannot be before the invoice date.",
      });
    }
  });

const salesOrderBaseSchema = z.object({
  customer_id: z.string().min(1, "Select a customer."),
  warehouse_id: z.string().min(1, "Select a warehouse."),
  order_date: isoDate,
  required_date: isoDate,
  notes: z.string().max(2000, "Notes are too long.").optional().or(z.literal("")),
  lines: z.array(salesLineSchema).min(1, "Add at least one order line."),
});

export const salesOrderSchema = salesOrderBaseSchema.superRefine((order, context) => {
  if (order.required_date < order.order_date) {
    context.addIssue({
      code: "custom",
      path: ["required_date"],
      message: "The required delivery date cannot be before the order date.",
    });
  }
});

export const posCheckoutSchema = salesOrderBaseSchema.extend({
  payment_method: z.enum(["cash", "card", "mobile_money", "credit"]).default("cash"),
  amount_received: z.number().finite().min(0, "Amount received cannot be negative.").optional(),
});

const promotionValueSchema = z
  .string()
  .trim()
  .regex(/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,4})?$/, "Enter a non-negative value with no more than four decimal places.");

export const salesPromotionSchema = z
  .object({
    code: z.string().trim().min(1, "Enter a promotion code.").max(40),
    name: z.string().trim().min(1, "Enter a promotion name.").max(200),
    type: z.enum(["percentage", "amount", "buy_x_get_y", "bundle", "volume_tier"]),
    value: promotionValueSchema,
    effective_from: isoDate,
    effective_to: z.union([z.literal(""), isoDate]),
    usage_limit: z.union([
      z.literal(""),
      z.string().regex(/^[1-9][0-9]*$/, "Usage limit must be a positive whole number."),
    ]),
    customer_group: z.string().trim().max(100),
  })
  .superRefine((promotion, context) => {
    if (promotion.type === "amount" && !moneyStringSchema.safeParse(promotion.value).success) {
      context.addIssue({
        code: "custom",
        path: ["value"],
        message: "Enter an amount with exactly two decimal places.",
      });
    }

    if (promotion.effective_to && promotion.effective_to < promotion.effective_from) {
      context.addIssue({
        code: "custom",
        path: ["effective_to"],
        message: "The end date cannot be before the start date.",
      });
    }
  });

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;
export type SalesOrderFormValues = z.infer<typeof salesOrderSchema>;
export type SalesPromotionFormValues = z.infer<typeof salesPromotionSchema>;
