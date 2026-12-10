import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SearchBar } from "@/components/SearchBar";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { KES } from "@/lib/format";
import {
  type BackendCustomer,
  type BackendMasterItem,
  type BackendTaxGroup,
  type BackendTaxRate,
  type BackendSupplier,
  type BackendWarehouse,
} from "@/lib/api-types";
import {
  masterCreate,
  masterDelete,
  masterList,
  masterUpdate,
  normalizeMasterItem,
  v1Api,
} from "@/lib/api-v1";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useList } from "@/lib/queryHooks";
import { useUrlSearchParam, useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { MasterDataImportPanel } from "@/features/master-data/components/MasterDataImportPanel";
import { TaxSettingsPanel } from "@/features/master-data/components/TaxSettingsPanel";
import { ItemsPanel } from "@/features/master-data/components/ItemsPanel";
import { PartyPanel } from "@/features/master-data/components/PartyPanel";
import { WarehousesPanel } from "@/features/master-data/components/WarehousesPanel";
import { MasterDataField as Field } from "@/features/master-data/components/MasterDataField";
import type { MasterDataImportType } from "@/features/master-data/hooks/useMasterDataImport";



const MASTER_DATA_TAB_VALUES = ["items", "tax", "customers", "suppliers", "warehouses", "import"] as const;

export function MasterDataPage() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useValidatedUrlSearchParam("tab", MASTER_DATA_TAB_VALUES, "items");
  const [q, setQ] = useUrlSearchParam("q");

  const masterQuery = useList(
    queryKeys.masterData.list(tab),
    async ({ signal }) => {
      if (tab === "items") {
        const [itemRows, groupRows] = await Promise.all([
          masterList(token!, "items", "", 2000, signal),
          v1Api.master.taxGroups(token!, signal),
        ]);
        return {
          items: itemRows.map(normalizeMasterItem) as BackendMasterItem[],
          taxGroups: groupRows.map((row) => ({
            id: String(row.id),
            code: String(row.code),
            name: String(row.name),
            tax_treatment: String(
              row.tax_treatment || "standard",
            ) as BackendTaxGroup["tax_treatment"],
          })),
        };
      }
      if (tab === "tax") {
        const rows = await v1Api.master.taxRates(token!, signal);
        return {
          taxRates: rows.map((row) => ({
            id: String(row.id),
            code: String(row.code),
            name: String(row.name),
            rate: Number(row.rate || 0),
            tax_type: String(row.tax_type || "vat"),
            basis: String(row.basis || "percentage"),
            effective_from: String(row.effective_from || "").slice(0, 10),
            effective_to: row.effective_to ? String(row.effective_to).slice(0, 10) : null,
            tax_groups: Array.isArray(row.tax_groups) ? row.tax_groups.map(String) : [],
          })) as BackendTaxRate[],
        };
      }
      if (tab === "warehouses") {
        const rows = await v1Api.master.warehouses(token!, signal);
        return {
          warehouses: rows.map((row) => ({
            id: String(row.id ?? ""),
            code: String(row.code ?? ""),
            name: String(row.name ?? ""),
            address: String(row.address_line1 ?? row.address ?? ""),
            city: (row.city as string | null) ?? null,
            manager: (row.manager_name as string | null) ?? null,
            phone: (row.phone as string | null) ?? null,
            is_active: row.is_active !== false,
          })) as BackendWarehouse[],
        };
      }
      if (tab === "customers") {
        const rows = await v1Api.master.customers(token!, "", signal);
        return {
          customers: rows.map((row) => ({
            id: String(row.id ?? ""),
            name: String(row.name ?? ""),
            kra_pin: String(row.tax_id ?? row.kra_pin ?? ""),
            contact: (row.contact_name as string | null) ?? (row.phone as string | null) ?? null,
            email: (row.email as string | null) ?? null,
            address: (row.address_line1 as string | null) ?? null,
            location: (row.city as string | null) ?? null,
            type: (row.customer_type as string | null) ?? null,
            segment: (row.customer_type as string | null) ?? null,
            credit_limit: Number(row.credit_limit ?? 0),
            payment_terms: (row.payment_terms as string | null) ?? null,
            balance: 0,
          })) as BackendCustomer[],
        };
      }
      if (tab === "suppliers") {
        const rows = await v1Api.master.vendors(token!, signal);
        return {
          suppliers: rows.map((row) => ({
            id: row.id,
            name: row.name,
            kra_pin: row.tax_id || "",
            contact: row.contact_name,
            email: row.email,
            phone: row.phone,
            payment_terms: null,
            credit_limit: Number(row.credit_limit || 0),
            balance: 0,
          })) as BackendSupplier[],
        };
      }
      return {};
    },
    { enabled: Boolean(token) },
  );
  const items = masterQuery.data?.items ?? EMPTY_ARRAY;
  const taxGroups = masterQuery.data?.taxGroups ?? [];
  const taxRates = masterQuery.data?.taxRates ?? [];
  const warehouses = masterQuery.data?.warehouses ?? EMPTY_ARRAY;
  const customers = masterQuery.data?.customers ?? EMPTY_ARRAY;
  const suppliers = masterQuery.data?.suppliers ?? EMPTY_ARRAY;
  const loading = masterQuery.isPending;
  const load = async (requestedTab = tab) => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.masterData.list(requestedTab) });
  };

  const filteredItems = useMemo(() => {
    const needle = q.toLowerCase();
    return items.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.item_code.toLowerCase().includes(needle) ||
        (row.barcode || "").toLowerCase().includes(needle),
    );
  }, [items, q]);

  const filteredWarehouses = useMemo(() => {
    const needle = q.toLowerCase();
    return warehouses.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        (row.code || "").toLowerCase().includes(needle) ||
        (row.city || "").toLowerCase().includes(needle),
    );
  }, [warehouses, q]);

  const filteredCustomers = useMemo(() => {
    const needle = q.toLowerCase();
    return customers.filter((row) =>
      [row.name, row.kra_pin, row.email, row.location].some((value) =>
        (value || "").toLowerCase().includes(needle),
      ),
    );
  }, [customers, q]);

  const filteredSuppliers = useMemo(() => {
    const needle = q.toLowerCase();
    return suppliers.filter((row) =>
      [row.name, row.kra_pin, row.email, row.phone].some((value) =>
        (value || "").toLowerCase().includes(needle),
      ),
    );
  }, [suppliers, q]);

  const refreshAfterImport = (type: MasterDataImportType) => load(type);

  return (
    <div>
      <PageHeader
        title="Master Data"
        description="Manage products, warehouses, and bulk imports against the live database."
      />

      <Tabs
        value={tab}
        onValueChange={setTab}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="items">Products / Items</TabsTrigger>
          <TabsTrigger value="tax">Tax settings</TabsTrigger>
          <TabsTrigger value="customers">Customers</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          <TabsTrigger value="warehouses">Warehouses</TabsTrigger>
          <TabsTrigger value="import">Import CSV</TabsTrigger>
        </TabsList>

        <div className="max-w-md">
          <SearchBar value={q} onChange={setQ} placeholder="Search code or name..." />
        </div>

        <TabsContent value="items">
          <p className="mb-3 text-sm text-muted-foreground">
            Product master list (all SKUs). Inventory shows stock on hand only — new items appear
            there after a goods receipt.
          </p>
          <ItemsPanel
            loading={loading}
            rows={filteredItems}
            taxGroups={taxGroups}
            token={token}
            onSaved={() => load("items")}
            onItemsChange={(nextItems) =>
              queryClient.setQueryData<{
                items: BackendMasterItem[];
                taxGroups: BackendTaxGroup[];
              }>(queryKeys.masterData.list("items"), (previous) =>
                previous
                  ? {
                      ...previous,
                      items:
                        typeof nextItems === "function" ? nextItems(previous.items) : nextItems,
                    }
                  : undefined,
              )
            }
          />
        </TabsContent>

        <TabsContent value="tax">
          <TaxSettingsPanel rates={taxRates} token={token} />
        </TabsContent>

        <TabsContent value="warehouses">
          <WarehousesPanel
            loading={loading}
            rows={filteredWarehouses}
            token={token}
            onSaved={() => load("warehouses")}
          />
        </TabsContent>

        <TabsContent value="customers">
          <PartyPanel
            kind="customer"
            loading={loading}
            rows={filteredCustomers}
            token={token}
            onSaved={() => load("customers")}
          />
        </TabsContent>

        <TabsContent value="suppliers">
          <PartyPanel
            kind="supplier"
            loading={loading}
            rows={filteredSuppliers}
            token={token}
            onSaved={() => load("suppliers")}
          />
        </TabsContent>

        <TabsContent value="import">
          <MasterDataImportPanel token={token} onImported={refreshAfterImport} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
