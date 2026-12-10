import { z } from "zod";

export const cashBankAccountSchema = z.object({
  account_code: z.string().trim().regex(/^11\d{2,4}$/, "Cash or bank account codes must start with 11 (for example 1110)"),
  account_name: z.string().trim().min(1, "Account name is required").max(160),
  currency_code: z.string().trim().transform((value) => value.toUpperCase()).pipe(z.string().regex(/^[A-Z]{3}$/, "Use a valid 3-letter ISO currency code such as KES or USD")),
  is_active: z.boolean(),
  is_postable: z.boolean(),
});

export type CashBankAccountFormValues = z.infer<typeof cashBankAccountSchema>;
