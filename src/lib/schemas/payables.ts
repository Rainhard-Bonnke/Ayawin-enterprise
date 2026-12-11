import { z } from "zod";

const calendarDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");

const positiveMoney = z.number().finite().positive().refine(
  (value) => Number.isSafeInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001,
  "Enter an amount with no more than two decimal places.",
);

export const supplierBillSchema = z.object({
  vendor_id: z.string().min(1, "Choose a supplier."),
  supplier_invoice_no: z.string().trim().min(1, "Enter the supplier invoice number.").max(100),
  bill_date: calendarDate,
  due_date: calendarDate,
  lines: z.array(z.object({
    description: z.string().trim().min(1, "Describe each bill line."),
    quantity: z.number().finite().positive().refine((value) => Number.isSafeInteger(Math.round(value * 10000)) && Math.abs(value * 10000 - Math.round(value * 10000)) < 0.000001, "Use up to four decimal places."),
    unit_price: z.number().finite().min(0).refine((value) => Number.isSafeInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001, "Use up to two decimal places."),
    tax_rate: z.number().finite().min(0).max(100),
    account_id: z.string().min(1, "Choose an expense or asset account."),
    goods_receipt_line_id: z.string().optional(),
    withholding_category_id: z.string().optional(),
  })).min(1, "Add at least one bill line."),
}).superRefine((value, context) => {
  if (value.due_date < value.bill_date) {
    context.addIssue({ code: "custom", path: ["due_date"], message: "Due date must be on or after the invoice date." });
  }
});

export const supplierPaymentSchema = z.object({
  vendor_id: z.string().min(1, "Choose a supplier."),
  bank_account_id: z.string().min(1, "Choose a bank or cash account."),
  payment_method: z.enum(["bank", "cheque"]),
  payment_date: calendarDate,
  reference_no: z.string().trim().max(100),
  allocations: z.array(z.object({ bill_id: z.string().min(1), amount: positiveMoney })).min(1, "Allocate the payment to at least one bill."),
}).superRefine((value, context) => {
  if (value.payment_method === "cheque" && !value.reference_no.trim()) {
    context.addIssue({ code: "custom", path: ["reference_no"], message: "Enter the cheque number." });
  }
});

export type SupplierBillFormValues = z.infer<typeof supplierBillSchema>;
export type SupplierPaymentFormValues = z.infer<typeof supplierPaymentSchema>;
