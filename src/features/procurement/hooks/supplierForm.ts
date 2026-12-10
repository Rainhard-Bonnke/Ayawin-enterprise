import { z } from "zod";
import { kenyanPhoneSchema, kraPinSchema, moneyStringSchema } from "@/schemas/common";

const optionalPhone = z.union([z.literal(""), kenyanPhoneSchema]);
const optionalEmail = z.union([z.literal(""), z.string().trim().email("Enter a valid email address")]);

export const procurementSupplierSchema = z.object({
  name: z.string().trim().min(1, "Supplier name is required").max(200),
  kra_pin: kraPinSchema,
  contact: z.string().trim().max(200),
  email: optionalEmail,
  phone: optionalPhone,
  payment_terms_id: z.string(),
  credit_limit: moneyStringSchema,
});

export type ProcurementSupplierFormValues = z.infer<typeof procurementSupplierSchema>;

export function buildProcurementSupplierPayload(values: ProcurementSupplierFormValues) {
  const form = procurementSupplierSchema.parse(values);
  return {
    vendor_code: form.kra_pin,
    name: form.name,
    tax_id: form.kra_pin,
    contact_name: form.contact || undefined,
    email: form.email || undefined,
    phone: form.phone || undefined,
    ...(form.payment_terms_id ? { payment_terms_id: form.payment_terms_id } : {}),
    credit_limit: Number(form.credit_limit),
  };
}
