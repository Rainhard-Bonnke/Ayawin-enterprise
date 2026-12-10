import { z } from "zod";
import { kenyanPhoneSchema } from "@/schemas/common";

const optionalPhoneSchema = z.union([z.literal(""), kenyanPhoneSchema]);

export const masterWarehouseFormSchema = z.object({
  code: z.string().trim().min(1, "Warehouse code is required").max(50),
  name: z.string().trim().min(1, "Warehouse name is required").max(200),
  address_line1: z.string().trim().max(500),
  city: z.string().trim().max(150),
  manager_name: z.string().trim().max(200),
  phone: optionalPhoneSchema,
});

export type MasterWarehouseFormValues = z.infer<typeof masterWarehouseFormSchema>;

export function buildMasterWarehousePayload(values: MasterWarehouseFormValues) {
  const parsed = masterWarehouseFormSchema.parse(values);
  return {
    code: parsed.code,
    name: parsed.name,
    ...(parsed.address_line1 ? { address_line1: parsed.address_line1 } : {}),
    ...(parsed.city ? { city: parsed.city } : {}),
    ...(parsed.manager_name ? { manager_name: parsed.manager_name } : {}),
    ...(parsed.phone ? { phone: parsed.phone } : {}),
  };
}
