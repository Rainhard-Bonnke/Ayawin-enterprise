import {
  type BackendInventoryItem,
  type BackendMasterItem,
  type BackendWarehouse,
} from "@/lib/api-types";
import { EMPTY_ARRAY, useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import {
  normalizeMasterItem,
  normalizeMasterWarehouse,
  v1Api,
  type InventoryFinding,
} from "@/lib/api-v1";

export function mapInventoryStockRows(rows: Record<string, unknown>[]): BackendInventoryItem[] {
  return rows.map((row, index) => ({
    item_id: String(row.item_id),
    product_id: index + 1,
    name: String(row.item_name || row.name || ""),
    sku: String(row.item_code || ""),
    barcode: null,
    category: String(row.category || ""),
    brand: null,
    abv: 0,
    pack_size: null,
    cost_price: Number(row.avg_unit_cost || 0),
    retail_price: Number(row.avg_unit_cost || 0) * 1.4,
    min_stock: Number(row.reorder_point || 0),
    warehouse_id: String(row.warehouse_id),
    warehouse: String(row.warehouse_name || row.warehouse_code || ""),
    stock: Number(row.quantity || 0),
    reserved_quantity: Number(row.reserved_quantity || 0),
    available_quantity: Number(row.available_quantity ?? row.quantity ?? 0),
    expiry_date: row.nearest_expiry_date ? String(row.nearest_expiry_date).slice(0, 10) : null,
  }));
}

export function useInventoryWorkspace(token: string | null) {
  const inventoryQuery = useList(
    queryKeys.inventory.workspace(),
    async ({ signal }) => {
      const [stockRows, warehouseRows, catalogRows] = await Promise.all([
        v1Api.inventory.stock(token!, 1000, "", signal),
        v1Api.master.warehouses(token!, signal),
        v1Api.master.items(token!, 2000, signal),
      ]);
      return {
        items: mapInventoryStockRows(stockRows),
        warehouses: warehouseRows.map(normalizeMasterWarehouse) as BackendWarehouse[],
        masterItems: catalogRows.map(normalizeMasterItem) as BackendMasterItem[],
      };
    },
    { enabled: Boolean(token) },
  );
  const findingsQuery = useList(
    queryKeys.inventory.findings(),
    ({ signal }) => v1Api.inventory.intelligenceFindings(token!, "open", signal),
    { enabled: Boolean(token) },
  );

  return {
    inventoryQuery,
    items: inventoryQuery.data?.items ?? EMPTY_ARRAY,
    warehouses: inventoryQuery.data?.warehouses ?? [],
    masterItems: inventoryQuery.data?.masterItems ?? [],
    findings: (findingsQuery.data ?? []) as InventoryFinding[],
    loading: inventoryQuery.isPending || inventoryQuery.isFetching,
    inventoryError: inventoryQuery.isError,
  };
}
