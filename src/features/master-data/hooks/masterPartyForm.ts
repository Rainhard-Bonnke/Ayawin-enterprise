import { z } from "zod";
import { kenyanPhoneSchema, kraPinSchema, moneyStringSchema } from "@/schemas/common";

const optionalPhoneSchema = z.union([z.literal(""), kenyanPhoneSchema]);
const optionalEmailSchema = z.union([
  z.literal(""),
  z.string().trim().email("Enter a valid email address"),
]);

export const masterPartyFormSchema = z.object({
  name: z.string().trim().min(1, "Legal name is required").max(200),
  kra_pin: kraPinSchema,
  email: optionalEmailSchema,
  contact: optionalPhoneSchema,
  location: z.string().trim().max(200),
  credit_limit: moneyStringSchema,
});

export type MasterPartyFormValues = z.infer<typeof masterPartyFormSchema>;

type CustomerPayload = {
  customer_code: string;
  name: string;
  tax_id: string;
  email: string | undefined;
  credit_limit: number;
  phone: string | undefined;
  city: string | undefined;
};

type SupplierPayload = {
  vendor_code: string;
  name: string;
  tax_id: string;
  email: string | undefined;
  credit_limit: number;
  contact_name: string | undefined;
  phone: string | undefined;
};

export function buildMasterPartyPayload(kind: "customer", form: MasterPartyFormValues): CustomerPayload;
export function buildMasterPartyPayload(kind: "supplier", form: MasterPartyFormValues): SupplierPayload;
export function buildMasterPartyPayload(
  kind: "customer" | "supplier",
  form: MasterPartyFormValues,
): CustomerPayload | SupplierPayload {
  const common = {
    name: form.name,
    tax_id: form.kra_pin,
    email: form.email || undefined,
    credit_limit: Number(form.credit_limit),
  };
  if (kind === "customer") {
    return {
      customer_code: form.kra_pin,
      ...common,
      phone: form.contact || undefined,
      city: form.location || undefined,
    };
  }
  return {
    vendor_code: form.kra_pin,
    ...common,
    contact_name: form.contact || undefined,
    phone: form.contact || undefined,
  };
}
