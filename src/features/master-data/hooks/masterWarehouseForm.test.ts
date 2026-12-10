import { describe, expect, it } from "vitest";
import { buildMasterWarehousePayload, masterWarehouseFormSchema } from "./masterWarehouseForm";

describe("master warehouse form rules", () => {
  it("rejects missing identifiers and invalid Kenyan phone numbers", () => {
    expect(
      masterWarehouseFormSchema.safeParse({
        code: "",
        name: "Main depot",
        address_line1: "Industrial Area",
        city: "Nairobi",
        manager_name: "Manager",
        phone: "555",
      }).success,
    ).toBe(false);
    expect(
      masterWarehouseFormSchema.safeParse({
        code: "WH-01",
        name: "Main depot",
        address_line1: "Industrial Area",
        city: "Nairobi",
        manager_name: "Manager",
        phone: "0712345678",
      }).success,
    ).toBe(true);
  });

  it("omits empty optional warehouse fields from the API payload", () => {
    expect(
      buildMasterWarehousePayload({
        code: " WH-01 ",
        name: " Main depot ",
        address_line1: "",
        city: " Nairobi ",
        manager_name: "",
        phone: "",
      }),
    ).toEqual({ code: "WH-01", name: "Main depot", city: "Nairobi" });
  });
});
