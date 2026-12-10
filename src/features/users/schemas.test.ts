import { describe, expect, it } from "vitest";
import {
  ipAllowlistSchema,
  mfaSetupSchema,
  mfaVerificationSchema,
  userInviteSchema,
  userRoleSchema,
} from "./schemas";

describe("userInviteSchema", () => {
  it("accepts a complete invite and Kenyan phone presentation", () => {
    expect(
      userInviteSchema.safeParse({
        username: "sales.rep",
        full_name: "Sales Representative",
        email: "sales.rep@example.test",
        phone: "+254712345678",
        role: "Sales Representative",
        password: "one-time-password",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid email, malformed phone and missing invite fields", () => {
    const result = userInviteSchema.safeParse({
      username: "",
      full_name: "",
      email: "invalid-email",
      phone: "07123",
      role: "",
      password: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining(["username", "full_name", "email", "phone", "role", "password"]),
      );
    }
  });

  it("allows an omitted phone number while requiring all other fields", () => {
    expect(
      userInviteSchema.safeParse({
        username: "cashier",
        full_name: "Cashier",
        email: "cashier@example.test",
        phone: "",
        role: "Cashier",
        password: "password",
      }).success,
    ).toBe(true);
  });
});

describe("other user administration form schemas", () => {
  it("requires a role name and accepts an optional description", () => {
    expect(
      userRoleSchema.safeParse({ name: " Finance Manager ", description: "Finance" }).data,
    ).toEqual({
      name: "Finance Manager",
      description: "Finance",
    });
    expect(userRoleSchema.safeParse({ name: " ", description: "" }).success).toBe(false);
  });

  it("requires a non-empty CIDR and accepts an optional scope", () => {
    expect(
      ipAllowlistSchema.safeParse({
        cidr: " 192.168.1.0/24 ",
        description: "Office",
        role_id: "role-1",
      }).success,
    ).toBe(true);
    expect(
      ipAllowlistSchema.safeParse({
        cidr: "2001:db8::/32",
        description: "Office",
        role_id: "role-1",
      }).success,
    ).toBe(true);
    expect(
      ipAllowlistSchema.safeParse({ cidr: "192.168.1.256/24", description: "", role_id: "" })
        .success,
    ).toBe(false);
    expect(
      ipAllowlistSchema.safeParse({ cidr: "192.168.1.0/33", description: "", role_id: "" }).success,
    ).toBe(false);
    expect(ipAllowlistSchema.safeParse({ cidr: "", description: "", role_id: "" }).success).toBe(
      false,
    );
  });

  it("requires a current password and a six-digit MFA code", () => {
    expect(mfaSetupSchema.safeParse({ password: "correct horse" }).success).toBe(true);
    expect(mfaSetupSchema.safeParse({ password: "" }).success).toBe(false);
    expect(mfaVerificationSchema.safeParse({ otp: "123456" }).success).toBe(true);
    expect(mfaVerificationSchema.safeParse({ otp: "12345x" }).success).toBe(false);
  });
});
