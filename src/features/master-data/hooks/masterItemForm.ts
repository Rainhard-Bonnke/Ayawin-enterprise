export type MasterItemForm = {
  item_code: string;
  name: string;
  barcode: string;
  standard_cost: string;
  reorder_point: string;
  tax_group_id: string;
  lot_tracking_enabled: boolean;
  etims_item_classification_code: string;
  etims_item_code: string;
  etims_item_type_code: string;
  etims_origin_country_code: string;
  etims_packaging_unit_code: string;
  etims_package_quantity: string;
  etims_quantity_unit_code: string;
  etims_tax_type_code: string;
};

export function buildMasterItemPayload(form: MasterItemForm) {
  return {
    item_code: form.item_code,
    body: {
      name: form.name,
      barcode: form.barcode || undefined,
      standard_cost: Number(form.standard_cost) || 0,
      reorder_point: Number(form.reorder_point) || 0,
      tax_group_id: form.tax_group_id,
      lot_tracking_enabled: form.lot_tracking_enabled,
      etims_item_classification_code: form.etims_item_classification_code || null,
      etims_item_code: form.etims_item_code || null,
      etims_item_type_code: form.etims_item_type_code || null,
      etims_origin_country_code: form.etims_origin_country_code || null,
      etims_packaging_unit_code: form.etims_packaging_unit_code || null,
      etims_package_quantity: form.etims_package_quantity
        ? Number(form.etims_package_quantity)
        : null,
      etims_quantity_unit_code: form.etims_quantity_unit_code || null,
      etims_tax_type_code: form.etims_tax_type_code || null,
    },
  };
}
