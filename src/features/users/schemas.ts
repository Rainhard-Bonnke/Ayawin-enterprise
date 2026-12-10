import { z } from "zod";
import { kenyanPhoneSchema } from "@/schemas/common";

function isValidCidr(value: string) {
  const [address, prefixText, ...extra] = value.split("/");
  if (!address || prefixText === undefined || extra.length > 0 || !/^\d+$/.test(prefixText)) {
    return false;
  }
  const prefix = Number(prefixText);
  if (address.includes(":")) {
    if (prefix < 0 || prefix > 128) return false;
    try {
      return new URL(`http://[${address}]/`).hostname.length > 2;
    } catch {
      return false;
    }
  }
  const octets = address.split(".");
  return (
    prefix >= 0 &&
    prefix <= 32 &&
    octets.length === 4 &&
    octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) >= 0 && Number(octet) <= 255)
  );
}

export const userInviteSchema = z.object({
  username: z.string().trim().min(1, "Enter a username.").max(100),
  full_name: z.string().trim().min(1, "Enter the user's full name.").max(200),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  phone: z.union([kenyanPhoneSchema, z.literal("")]),
  role: z.string().trim().min(1, "Choose a role.").max(120),
  password: z.string().min(1, "Enter an initial password.").max(256),
});

export type UserInviteFormValues = z.infer<typeof userInviteSchema>;

export const userRoleSchema = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(100),
  description: z.string().trim(),
});
export type UserRoleFormValues = z.infer<typeof userRoleSchema>;

export const ipAllowlistSchema = z.object({
  cidr: z
    .string()
    .trim()
    .min(1, "Enter a CIDR range.")
    .max(100)
    .refine(isValidCidr, "Enter a valid IPv4 or IPv6 CIDR range."),
  description: z.string().trim().max(200, "Keep the description under 200 characters."),
  role_id: z.string(),
});
export type IpAllowlistFormValues = z.infer<typeof ipAllowlistSchema>;

export const mfaSetupSchema = z.object({
  password: z.string().min(1, "Enter your current password."),
});
export type MfaSetupFormValues = z.infer<typeof mfaSetupSchema>;

export const mfaVerificationSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});
export type MfaVerificationFormValues = z.infer<typeof mfaVerificationSchema>;
