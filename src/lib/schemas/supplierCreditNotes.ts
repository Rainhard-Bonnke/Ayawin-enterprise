import { z } from "zod";

const calendarDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Enter a valid calendar date.");

const amount = z.string().trim().regex(/^\d{1,16}(?:\.\d{1,2})?$/, "Enter a non-negative amount within the supported range with up to two decimal places.");
const quantity = z.string().trim().regex(/^\d{1,14}(?:\.\d{1,4})?$/, "Enter a quantity within the supported range with up to four decimal places.").refine((value) => Number(value) > 0, "Enter a returned quantity greater than zero.");
const emptyOrId = z.string().max(100);
const optionalAmount = amount.or(z.literal(""));
const optionalAllocation = z.object({
  bill_id: z.string().max(100),
  amount: optionalAmount,
}).superRefine((value, context) => {
  if (Boolean(value.bill_id) !== Boolean(value.amount)) {
    context.addIssue({ code: "custom", path: ["bill_id"], message: "Select a bill and enter its allocation, or leave both blank." });
  }
});

const toCents = (value: string) => {
  if (!/^\d{1,16}(?:\.\d{1,2})?$/.test(value)) return 0n;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole || "0") * 100n + BigInt(fraction.padEnd(2, "0"));
};

export const supplierReturnCreditDraftSchema = z.object({
  disposition_id: z.string().min(1, "Select a supplier return claim."),
  source_bill_line_id: z.string().min(1, "Select the original invoice line."),
  credit_note_no: z.string().trim().min(1, "Enter the supplier credit note number.").max(100),
  credit_date: calendarDate,
  received_date: calendarDate,
  reference_no: z.string().max(100),
  returned_quantity: quantity,
  inventory_claim_amount: amount,
  vat_amount: amount,
  allocations: z.array(optionalAllocation),
  refund_amount: optionalAmount,
  refund_bank_account_id: emptyOrId,
  refund_reference_no: z.string().max(100),
  unapplied_amount: optionalAmount,
  unapplied_account_id: emptyOrId,
  court_dispute_determined_on: z.union([calendarDate, z.literal("")]),
  court_case_reference: z.string().max(100),
}).superRefine((value, context) => {
  const hasCourtDate = Boolean(value.court_dispute_determined_on);
  const hasCourtRef = Boolean(value.court_case_reference.trim());
  if (hasCourtDate !== hasCourtRef) {
    context.addIssue({ code: "custom", path: [hasCourtDate ? "court_case_reference" : "court_dispute_determined_on"], message: "Enter both the court determination date and case reference, or leave both blank." });
  }
  if (value.refund_amount && toCents(value.refund_amount) > 0n && (!value.refund_bank_account_id || !value.refund_reference_no.trim())) {
    context.addIssue({ code: "custom", path: ["refund_bank_account_id"], message: "A cash refund requires a receiving account and reference." });
  }
  if (value.unapplied_amount && toCents(value.unapplied_amount) > 0n && !value.unapplied_account_id) {
    context.addIssue({ code: "custom", path: ["unapplied_account_id"], message: "Choose an account for unapplied supplier credit." });
  }
  const principal = toCents(value.inventory_claim_amount);
  const vat = toCents(value.vat_amount);
  const refund = value.refund_amount ? toCents(value.refund_amount) : 0n;
  const unapplied = value.unapplied_amount ? toCents(value.unapplied_amount) : 0n;
  const allocated = value.allocations.reduce((sum, row) => sum + (row.bill_id && row.amount ? toCents(row.amount) : 0n), 0n);
  if (principal + vat <= 0n) {
    context.addIssue({ code: "custom", path: ["inventory_claim_amount"], message: "Credit note total must be greater than zero." });
  }
  if (principal + vat !== allocated + refund + unapplied) {
    context.addIssue({ code: "custom", path: ["allocations"], message: "Bill allocations, refund and unapplied credit must equal the gross credit note total." });
  }
});

export type SupplierReturnCreditDraftValues = z.infer<typeof supplierReturnCreditDraftSchema>;
