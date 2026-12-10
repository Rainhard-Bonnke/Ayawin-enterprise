import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Plus,
  ScanBarcode,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ListPagination } from "@/components/ListPagination";
import { QuietNote } from "@/components/QuietNote";
import { exportWorkbook } from "@/lib/excel";
import { trackEvent } from "@/lib/event-tracker";
import { KES, fmtDate } from "@/lib/format";
import { useAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { useAction } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { v1Api, type InventoryFinding } from "@/lib/api-v1";
import { useInventoryWorkspace } from "@/features/inventory/hooks/useInventoryWorkspace";
import { InventorySummaryCards } from "@/features/inventory/components/InventorySummaryCards";
import { InventoryFindingQueue } from "@/features/inventory/components/InventoryFindingQueue";
import { InventoryStockInsights } from "@/features/inventory/components/InventoryStockInsights";
import { InventoryStockTable } from "@/features/inventory/components/InventoryStockTable";
import { InventoryStockFilters } from "@/features/inventory/components/InventoryStockFilters";
import {
  InventoryTransferDialog,
  type InventoryTransferForm,
} from "@/features/inventory/components/InventoryTransferDialog";



export function InventoryPage() {
  const { token, user } = useAuth();
  const [q, setQ] = useUrlSearchParam("q", "");
  const [cat, setCat] = useUrlSearchParam("category", "all");
  const [wh, setWh] = useUrlSearchParam("warehouse", "all");
  const [sort, setSort] = useUrlSearchParam("sort", "name");
  const [pageValue, setPageValue] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageValue) || 1);
  const setPage = (next: number) => setPageValue(String(Math.max(1, next)));
  const inventory = useInventoryWorkspace(token);
  const { inventoryQuery, items, warehouses, masterItems, findings, loading, inventoryError } =
    inventory;
  const [analyzing, setAnalyzing] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transferForm, setTransferForm] = useState<InventoryTransferForm>({
    from_warehouse_id: "",
    to_warehouse_id: "",
    item_id: "",
    quantity: "",
    notes: "",
  });

  const pageSize = 6;

  const loadInventory = async () => {
    await inventoryQuery.refetch();
  };
  const analyzeAction = useAction({
    mutationFn: () => v1Api.inventory.analyzeInventory(token!),
    invalidate: [queryKeys.inventory.findings()],
  });
  const reviewAction = useAction({
    mutationFn: (input: { id: string; status: "acknowledged" | "resolved" }) =>
      v1Api.inventory.reviewFinding(token!, input.id, input.status),
    invalidate: [queryKeys.inventory.findings()],
  });
  const dispatchAction = useAction({
    mutationFn: (body: {
      from_warehouse_id: string;
      to_warehouse_id: string;
      lines: Array<{ item_id: string; quantity: number }>;
      notes?: string;
    }) => v1Api.inventory.dispatchTransfer(token!, body),
    invalidate: [queryKeys.inventory.workspace(), queryKeys.inventory.transfers()],
  });

  const runInventoryAnalysis = async () => {
    if (!token) return;
    setAnalyzing(true);
    try {
      const result = await analyzeAction.mutateAsync(undefined);
      toast.success(result.run.summary || "Inventory checks complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Inventory analysis failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const reviewFinding = async (finding: InventoryFinding, status: "acknowledged" | "resolved") => {
    if (!token) return;
    try {
      await reviewAction.mutateAsync({ id: finding.id, status });
      toast.success(status === "resolved" ? "Finding resolved" : "Finding acknowledged");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update finding");
    }
  };

  const filtered = useMemo(
    () =>
      items
        .filter((p) => {
          const matchesCategory = cat === "all" || p.category === cat;
          const matchesWarehouse = wh === "all" || p.warehouse === wh;
          const query = q.toLowerCase();
          const matchesQuery =
            p.name.toLowerCase().includes(query) ||
            p.sku.toLowerCase().includes(query) ||
            (p.barcode || "").toLowerCase().includes(query);
          return matchesCategory && matchesWarehouse && matchesQuery;
        })
        .sort((a, b) => {
          if (sort === "stock") return Number(a.stock) - Number(b.stock);
          if (sort === "expiry")
            return String(a.expiry_date || "").localeCompare(String(b.expiry_date || ""));
          return a.name.localeCompare(b.name);
        }),
    [items, q, cat, wh, sort],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const totalValue = useMemo(
    () => items.reduce((sum, row) => sum + Number(row.stock || 0) * Number(row.cost_price || 0), 0),
    [items],
  );
  const calculatedLowStockCount = useMemo(
    () =>
      items.filter(
        (row) =>
          Number(row.min_stock || 0) > 0 && Number(row.stock || 0) <= Number(row.min_stock || 0),
      ).length,
    [items],
  );
  const lowStockCount = calculatedLowStockCount;
  const skuCount = useMemo(() => new Set(items.map((row) => row.sku)).size, [items]);

  const reorderDraft = useMemo(
    () =>
      items
        .filter(
          (row) =>
            Number(row.min_stock || 0) > 0 && Number(row.stock || 0) <= Number(row.min_stock || 0),
        )
        .slice(0, 12)
        .map((row) => ({
          sku: row.sku,
          product: row.name,
          warehouse: row.warehouse,
          qty: Math.max(0, Number(row.min_stock || 0) * 2 - Number(row.stock || 0)),
        })),
    [items],
  );

  const expiringSoon = useMemo(() => {
    const now = Date.now();
    return filtered
      .filter((row) => {
        if (!row.expiry_date) return false;
        const expiry = new Date(row.expiry_date).getTime();
        const daysLeft = (expiry - now) / 86400000;
        return daysLeft <= 45;
      })
      .sort((a, b) => String(a.expiry_date).localeCompare(String(b.expiry_date)))
      .slice(0, 6);
  }, [filtered]);

  const openTransfer = async () => {
    if (!token) return;
    const first = filtered[0];
    const catalog = masterItems;
    setTransferForm({
      from_warehouse_id:
        warehouses.find((w) => w.name === first?.warehouse)?.id?.toString() ||
        warehouses[0]?.id?.toString() ||
        "",
      to_warehouse_id: warehouses[1]?.id?.toString() || warehouses[0]?.id?.toString() || "",
      item_id: first?.item_id || catalog[0]?.id || "",
      quantity: "1",
      notes: "",
    });
    setTransferOpen(true);
  };

  const submitTransfer = async () => {
    if (!token) return;
    const qty = Number(transferForm.quantity);
    if (
      !transferForm.from_warehouse_id ||
      !transferForm.to_warehouse_id ||
      !transferForm.item_id ||
      qty <= 0
    ) {
      toast.error("Fill from/to warehouse, item, and quantity");
      return;
    }
    if (transferForm.from_warehouse_id === transferForm.to_warehouse_id) {
      toast.error("Choose different source and destination warehouses");
      return;
    }
    setSaving(true);
    try {
      const result = await dispatchAction.mutateAsync({
        from_warehouse_id: transferForm.from_warehouse_id,
        to_warehouse_id: transferForm.to_warehouse_id,
        lines: [{ item_id: transferForm.item_id, quantity: qty }],
        notes: transferForm.notes || undefined,
      });
      toast.success(`Transfer dispatched and in transit: ${result.transfer_no}`);
      setTransferOpen(false);
      setPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setSaving(false);
    }
  };

  const exportInventory = () => {
    void trackEvent({
      action: "inventory_export_xlsx",
      entityType: "report",
      entityId: "inventory",
      details: { rows: filtered.length },
      scenario: "inventory",
      context: { q, cat, wh, sort, rows: filtered.length },
    });

    exportWorkbook("ayawin-stock-solution-inventory.xlsx", [
      {
        name: "Inventory",
        rows: filtered.map((p) => ({
          SKU: p.sku,
          Product: p.name,
          Brand: p.brand ?? "",
          Category: p.category,
          "Pack Size": p.pack_size ?? "",
          Warehouse: p.warehouse,
          Stock: Number(p.stock || 0),
          "Min Stock": Number(p.min_stock || 0),
          "Cost Price": Number(p.cost_price || 0),
          "Retail Price": Number(p.retail_price || 0),
          Expiry: p.expiry_date ? fmtDate(p.expiry_date) : "",
          Barcode: p.barcode ?? "",
        })),
      },
      {
        name: "Reorder Draft",
        rows: reorderDraft.map((row) => ({
          SKU: row.sku,
          Product: row.product,
          Warehouse: row.warehouse,
          Quantity: row.qty,
        })),
      },
    ]);
  };

  return (
    <div>
      <PageHeader
        title="Inventory & Warehouse"
        description="Live stock by item and warehouse. Use controlled receipt, material request, and count workflows to keep inventory records in sync."
        actions={
          <>
            <Button variant="outline" onClick={exportInventory}>
              <ScanBarcode className="mr-2 h-4 w-4" />
              Export XLSX
            </Button>
            {hasPermission(user, "inventory.adjust") && (
              <Button
                variant="outline"
                onClick={() => void openTransfer()}
                disabled={warehouses.length < 2}
              >
                <ArrowLeftRight className="mr-2 h-4 w-4" />
                Transfer
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/stock-adjustments">Physical count</Link>
            </Button>
            <Button asChild>
              <Link to="/procurement">
                <Plus className="mr-2 h-4 w-4" />
                Receive against PO
              </Link>
            </Button>
          </>
        }
      />

      <InventorySummaryCards
        totalValue={totalValue}
        skuCount={skuCount}
        lowStockCount={lowStockCount}
        expiryCount={expiringSoon.length}
        hasExpiry={items.some((row) => row.expiry_date)}
        loading={loading}
        error={inventoryError}
      />
      <QuietNote
        scenario="inventory"
        contextKey={`${q}-${cat}-${wh}-${sort}-${paged.length}`}
        context={{
          q,
          cat,
          wh,
          sort,
          items: paged,
          lowStockCount,
          expiringSoon: expiringSoon.length,
        }}
        className="mb-4"
      />

      <InventoryFindingQueue
        findings={findings}
        loading={loading}
        analyzing={analyzing}
        error={inventoryError}
        onAnalyze={() => void runInventoryAnalysis()}
        onReview={(finding, status) => void reviewFinding(finding, status)}
      />
      <InventoryStockInsights
        reorderRows={reorderDraft}
        expiringRows={expiringSoon}
        loading={loading}
        error={inventoryError}
      />
      <Card>
        <CardContent className="p-4">
          <InventoryStockFilters
            query={q}
            category={cat}
            warehouse={wh}
            sort={sort}
            categories={Array.from(new Set(items.map((row) => row.category).filter(Boolean))).sort()}
            warehouses={warehouses}
            onQueryChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            onCategoryChange={(value) => {
              setCat(value);
              setPage(1);
            }}
            onWarehouseChange={(value) => {
              setWh(value);
              setPage(1);
            }}
            onSortChange={setSort}
          />

          <InventoryStockTable rows={paged} loading={loading} error={inventoryError} />
          <ListPagination
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <InventoryTransferDialog
        open={transferOpen}
        form={transferForm}
        warehouses={warehouses}
        items={masterItems}
        saving={saving}
        onOpenChange={setTransferOpen}
        onFieldChange={(field, value) =>
          setTransferForm((previous) => ({ ...previous, [field]: value }))
        }
        onSubmit={() => void submitTransfer()}
      />    </div>
  );
}
