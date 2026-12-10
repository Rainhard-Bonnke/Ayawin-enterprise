import { describe, expect, it } from "vitest";
import { buildMasterItemPayload, type MasterItemForm } from "@/features/master-data/hooks/masterItemForm";

const form: MasterItemForm = {
  item_code: "SKU-100",
  name: "Orange Soda",
  barcode: "1234567890123",
  standard_cost: "18.25",
  reorder_point: "6.5",
  tax_group_id: "tax-standard",
  lot_tracking_enabled: true,
  etims_item_classification_code: "501",
  etims_item_code: "KRA-001",
  etims_item_type_code: "1",
  etims_origin_country_code: "KE",
  etims_packaging_unit_code: "BOT",
  etims_package_quantity: "24",
  etims_quantity_unit_code: "LTR",
  etims_tax_type_code: "A",
};

describe("buildMasterItemPayload", () => {
  it("keeps the item code separate and normalizes numeric and optional KRA mapping fields", () => {
    expect(buildMasterItemPayload(form)).toEqual({
      item_code: "SKU-100",
      body: {
        name: "Orange Soda",
        barcode: "1234567890123",
        standard_cost: 18.25,
        reorder_point: 6.5,
        tax_group_id: "tax-standard",
        lot_tracking_enabled: true,
        etims_item_classification_code: "501",
        etims_item_code: "KRA-001",
        etims_item_type_code: "1",
        etims_origin_country_code: "KE",
        etims_packaging_unit_code: "BOT",
        etims_package_quantity: 24,
        etims_quantity_unit_code: "LTR",
        etims_tax_type_code: "A",
      },
    });
  });

  it("converts empty optional KRA fields to null and empty numeric values to zero", () => {
    expect(
      buildMasterItemPayload({
        ...form,
        standard_cost: "",
        reorder_point: "",
        etims_item_classification_code: "",
        etims_item_code: "",
        etims_item_type_code: "",
        etims_origin_country_code: "",
        etims_packaging_unit_code: "",
        etims_package_quantity: "",
        etims_quantity_unit_code: "",
        etims_tax_type_code: "",
      }),
    ).toMatchObject({
      body: {
        standard_cost: 0,
        reorder_point: 0,
        etims_item_classification_code: null,
        etims_item_code: null,
        etims_item_type_code: null,
        etims_origin_country_code: null,
        etims_packaging_unit_code: null,
        etims_package_quantity: null,
        etims_quantity_unit_code: null,
        etims_tax_type_code: null,
      },
    });
  });
});
