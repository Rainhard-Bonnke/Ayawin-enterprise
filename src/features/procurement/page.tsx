import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GoodsReceiptsTable } from "@/features/procurement/components/GoodsReceiptsTable";
import { GoodsReceiptDialog } from "@/features/procurement/components/GoodsReceiptDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuietNote } from "@/components/QuietNote";
import { SupplierDialog, type SupplierPaymentTerm } from "@/features/procurement/components/SupplierDialog";
import { SupplierDirectory } from "@/features/procurement/components/SupplierDirectory";
import { PurchaseOrdersTable } from "@/features/procurement/components/PurchaseOrdersTable";
import { SupplierHealthSummary } from "@/features/procurement/components/SupplierHealthSummary";
import type { ReceivingLine } from "@/features/procurement/types";
import { buildProcurementSupplierPayload, type ProcurementSupplierFormValues } from "@/features/procurement/hooks/supplierForm";
import { KES, fmtDate } from "@/lib/format";
import { exportWorkbook } from "@/lib/excel";
import { supplierScoreFromBalances } from "@/lib/smartSignals";
import { trackEvent } from "@/lib/event-tracker";
import { useAuth } from "@/lib/auth";
import {
  type BackendPurchaseOrder,
  type BackendGoodsReceipt,
  type BackendSupplier,
} from "@/lib/api-types";
import { masterCreate, masterDelete, masterList, masterUpdate, v1Api } from "@/lib/api-v1";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useAction, useList } from "@/lib/queryHooks";
import { useUrlSearchParam, useValidatedUrlSearchParam } from "@/lib/urlSearchState";

const PROCUREMENT_TAB_VALUES = ["purchase-orders", "receipts", "suppliers"] as const;


export function Procurement() {
  const { token } = useAuth();
  const [tab, setTab] = useValidatedUrlSearchParam("tab", PROCUREMENT_TAB_VALUES, "purchase-orders");
  const [q, setQ] = useUrlSearchParam("q", "");
  const [status, setStatus] = useUrlSearchParam("status", "all");
  const [sort, setSort] = useUrlSearchParam("sort", "date");
  const [pageValue, setPageValue] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageValue) || 1);
  const setPage = (next: number) => setPageValue(String(Math.max(1, next)));
  const ordersQuery = useList(
    queryKeys.procurement.orders(),
    async ({ signal }) => {
      const rows = await v1Api.procurement.purchaseOrders(token!, signal);
      const statusMap: Record<string, BackendPurchaseOrder["status"]> = {
        draft: "Draft",
        submitted: "Sent",
        approved: "Approved",
        sent: "Sent",
        partial: "Approved",
        received: "Received",
        closed: "Received",
        cancelled: "Cancelled",
      };
      return rows.map((row) => {
        const status = String(row.status || "draft").toLowerCase();
        return {
          id: String(row.po_number || row.id),
          internal_id: String(row.id),
          date: String(row.order_date || row.created_at || "").slice(0, 10),
          supplier: String(row.vendor_name || ""),
          warehouse: String(row.warehouse_name || ""),
          items: 0,
          total: Number(row.total_amount || 0),
          status: statusMap[status] || "Draft",
        };
      });
    },
    { enabled: Boolean(token) },
  );
  const supplierQuery = useList(
    queryKeys.suppliers.list(),
    async ({ signal }) => {
      const rows = await v1Api.master.vendors(token!, signal);
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        kra_pin: row.tax_id || "",
        contact: row.contact_name,
        email: row.email,
        phone: row.phone,
        payment_terms: null,
        payment_terms_id: row.payment_terms_id ?? null,
        credit_limit: Number(row.credit_limit || 0),
        balance: 0,
      }));
    },
    { enabled: Boolean(token) },
  );
  const paymentTermsQuery = useList(
    queryKeys.procurement.paymentTerms(),
    async ({ signal }) => {
      const rows = await masterList(token!, "payment-terms", "", 200, signal);
      return rows.map((row) => ({
        id: String(row.id),
        code: String(row.code ?? ""),
        name: String(row.name ?? row.code ?? ""),
      } satisfies SupplierPaymentTerm));
    },
    { enabled: Boolean(token) },
  );
  const receiptsQuery = useList(
    queryKeys.procurement.goodsReceipts(),
    async ({ signal }) => {
      const rows = await v1Api.procurement.goodsReceipts(token!, signal);
      return rows.map((row) => ({
        id: String(row.id),
        grn_number: String(row.grn_number || row.id),
        po_number: row.po_number ? String(row.po_number) : undefined,
        receipt_date: row.received_date ? String(row.received_date).slice(0, 10) : undefined,
        status: row.status ? String(row.status) : undefined,
        notes: row.notes ? String(row.notes) : null,
        vendor_id: row.vendor_id ? String(row.vendor_id) : undefined,
        vendor_name: row.vendor_name ? String(row.vendor_name) : undefined,
        purchase_order_id: row.purchase_order_id ? String(row.purchase_order_id) : undefined,
      }));
    },
    { enabled: Boolean(token) && tab === "receipts" },
  );
  const approveOrderAction = useAction({
    mutationFn: (id: string) => v1Api.procurement.approvePurchaseOrder(token!, id),
    invalidate: [queryKeys.procurement.orders()],
  });
  const receiveOrderAction = useAction({
    mutationFn: (input: {
      purchaseOrderId: string;
      receivedDate: string;
      notes: string;
      lines: ReceivingLine[];
    }) =>
      v1Api.procurement.receivePurchaseOrder(token!, input.purchaseOrderId, {
        received_date: input.receivedDate,
        notes: input.notes,
        lines: input.lines
          .filter((line) => Number(line.receive_quantity) > 0)
          .map((line) => ({
            po_line_id: line.po_line_id,
            item_id: line.item_id,
            quantity: Number(line.receive_quantity),
            unit_cost: line.unit_cost,
            batch_no: line.batch_no.trim() || undefined,
            expiry_date: line.expiry_date || undefined,
            inspection_status: line.inspection_status,
            inspection_reason: line.inspection_reason.trim() || undefined,
          })),
      }),
    invalidate: [
      queryKeys.procurement.orders(),
      queryKeys.procurement.goodsReceipts(),
      queryKeys.inventory.workspace(),
    ],
  });
  const saveSupplierAction = useAction({
    mutationFn: (input: { supplierId?: string; payload: Record<string, unknown> }) =>
      input.supplierId
        ? masterUpdate(token!, "vendors", input.supplierId, input.payload)
        : masterCreate(token!, "vendors", input.payload),
    invalidate: [queryKeys.suppliers.list()],
  });
  const deleteSupplierAction = useAction({
    mutationFn: (supplierId: string) => masterDelete(token!, "vendors", supplierId),
    invalidate: [queryKeys.suppliers.list()],
  });
  const orders = ordersQuery.data ?? EMPTY_ARRAY;
  const suppliers = (supplierQuery.data ?? EMPTY_ARRAY).map((supplier) => ({
    ...supplier,
    payment_terms:
      paymentTermsQuery.data?.find((term) => term.id === supplier.payment_terms_id)?.name ??
      supplier.payment_terms ??
      null,
  }));
  const receipts = receiptsQuery.data ?? [];
  const ordersLoading = ordersQuery.isPending;
  const suppliersLoading = supplierQuery.isPending;
  const [supplierDialogOpen, setSupplierDialogOpen] = useState(false);
  const [supplierEditing, setSupplierEditing] = useState<BackendSupplier | null>(null);
  const [receivingOrder, setReceivingOrder] = useState<Record<string, unknown> | null>(null);
  const [receivingLines, setReceivingLines] = useState<ReceivingLine[]>([]);
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptNotes, setReceiptNotes] = useState("");
  const [receiptSaving, setReceiptSaving] = useState(false);

  const pageSize = 5;

  const loadOrders = async () => {
    await ordersQuery.refetch();
  };

  const orderRows = useMemo(
    () =>
      orders
        .filter(
          (p) =>
            (status === "all" || p.status === status) &&
            (p.id.toLowerCase().includes(q.toLowerCase()) ||
              p.supplier.toLowerCase().includes(q.toLowerCase())),
        )
        .sort((a, b) => {
          if (sort === "total") return b.total - a.total;
          if (sort === "status") return a.status.localeCompare(b.status);
          return b.date.localeCompare(a.date);
        }),
    [orders, q, sort, status],
  );

  const supplierRows = useMemo(
    () =>
      suppliers
        .filter((s) => {
          const query = q.toLowerCase();
          return (
            s.name.toLowerCase().includes(query) ||
            s.kra_pin.toLowerCase().includes(query) ||
            (s.email || "").toLowerCase().includes(query) ||
            (s.contact || "").toLowerCase().includes(query)
          );
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [suppliers, q],
  );

  const totalPages = Math.max(1, Math.ceil(orderRows.length / pageSize));
  const pagedOrders = orderRows.slice((page - 1) * pageSize, page * pageSize);

  const setOrderStatus = async (
    row: BackendPurchaseOrder,
    nextStatus: BackendPurchaseOrder["status"],
  ) => {
    if (!token) return;
    const internalId = row.internal_id;
    if (!internalId) {
      toast.error("This purchase order is not connected to the database");
      return;
    }

    try {
      if (nextStatus !== "Approved")
        throw new Error("This action is not supported by the live purchase-order workflow.");
      await approveOrderAction.mutateAsync(String(internalId));
      toast.success(`Status set to ${nextStatus}`);
      setPage(1);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update status");
    }
  };

  const receiveOrder = async (row: BackendPurchaseOrder) => {
    if (!token) return;
    const internalId = row.internal_id;
    if (!internalId) {
      toast.error("This purchase order is not connected to the database");
      return;
    }

    try {
      const purchaseOrder = await v1Api.procurement.purchaseOrder(token, String(internalId));
      const lines = (purchaseOrder.lines || [])
        .map((line) => {
          const ordered = Number(line.quantity || 0);
          const received = Number(line.qty_received || 0);
          return {
            po_line_id: String(line.id),
            item_id: String(line.item_id),
            item_code: String(line.item_code || ""),
            item_name: String(line.item_name || ""),
            ordered_quantity: ordered,
            received_before: received,
            remaining_quantity: Math.max(0, ordered - received),
            unit_cost: Number(line.unit_cost || 0),
            lot_tracking_enabled: line.lot_tracking_enabled === true,
            expiry_tracking_enabled: line.expiry_tracking_enabled === true,
            receive_quantity: String(Math.max(0, ordered - received)),
            batch_no: "",
            expiry_date: "",
            inspection_status: "accept",
            inspection_reason: "",
          } satisfies ReceivingLine;
        })
        .filter((line) => line.remaining_quantity > 0);
      if (!lines.length)
        throw new Error("This purchase order has no outstanding quantities to receive.");
      setReceivingOrder(purchaseOrder);
      setReceivingLines(lines);
      setReceivedDate(new Date().toISOString().slice(0, 10));
      setReceiptNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load purchase-order lines");
    }
  };

  const submitReceipt = async () => {
    if (!token || !receivingOrder) return;
    const receiving = receivingLines.filter((line) => Number(line.receive_quantity) > 0);
    if (!receiving.length)
      return toast.error("Enter a positive received quantity on at least one line.");
    for (const line of receiving) {
      const quantity = Number(line.receive_quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > line.remaining_quantity) {
        return toast.error(
          `${line.item_code} quantity must be positive and no more than the outstanding PO quantity.`,
        );
      }
      if (line.lot_tracking_enabled && !line.batch_no.trim()) {
        return toast.error(`${line.item_code} requires a batch number.`);
      }
      if ((line.lot_tracking_enabled || line.expiry_tracking_enabled) && !line.expiry_date) {
        return toast.error(`${line.item_code} requires an expiry date.`);
      }
      if (line.inspection_status !== "accept" && !line.inspection_reason.trim()) {
        return toast.error(
          `${line.item_code} needs an inspection reason when quarantined or rejected.`,
        );
      }
    }
    setReceiptSaving(true);
    try {
      const result = await receiveOrderAction.mutateAsync({
        purchaseOrderId: String(receivingOrder.id),
        receivedDate,
        notes: receiptNotes.trim(),
        lines: receiving,
      });
      toast.success(`GRN created: ${String(result.grn_number || result.id || "posted")}`);
      setReceivingOrder(null);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to receive order");
    } finally {
      setReceiptSaving(false);
    }
  };

  const exportProcurement = () => {
    void trackEvent({
      action: "procurement_export_xlsx",
      entityType: "report",
      entityId: "procurement",
      details: { orders: orderRows.length, suppliers: supplierRows.length },
      scenario: "procurement",
      context: { q, status, sort, orders: orderRows.length, suppliers: supplierRows.length },
    });

    exportWorkbook("ayawin-stock-solution-procurement.xlsx", [
      {
        name: "Purchase Orders",
        rows: orderRows.map((p) => ({
          "PO #": p.id,
          Date: fmtDate(p.date),
          Supplier: p.supplier,
          Items: p.items,
          Total: p.total,
          Status: p.status,
        })),
      },
      {
        name: "Suppliers",
        rows: supplierRows.map((s) => {
          const score = supplierScoreFromBalances(
            Number(s.balance || 0),
            Number(s.credit_limit || 0),
          );
          return {
            Supplier: s.name,
            "KRA PIN": s.kra_pin,
            Contact: s.contact ?? "",
            Email: s.email ?? "",
            Phone: s.phone ?? "",
            Terms: s.payment_terms ?? "",
            "Credit Limit": Number(s.credit_limit || 0),
            Balance: Number(s.balance || 0),
            Score: score.score,
          };
        }),
      },
    ]);
  };

  const openCreateSupplier = () => {
    setSupplierEditing(null);
    setSupplierDialogOpen(true);
  };

  const openEditSupplier = (supplier: BackendSupplier) => {
    setSupplierEditing(supplier);
    setSupplierDialogOpen(true);
  };

  const saveSupplier = async (values: ProcurementSupplierFormValues) => {
    if (!token) return;
    const payload = buildProcurementSupplierPayload(values);
    try {
      const result = await saveSupplierAction.mutateAsync({
        supplierId: supplierEditing ? String(supplierEditing.id) : undefined,
        payload,
      });
      if (supplierEditing) {
        void trackEvent({
          action: "supplier_updated",
          entityType: "supplier",
          entityId: String(result.id),
          details: { name: result.name, kra_pin: result.tax_id },
          scenario: "procurement",
          context: payload,
        });
        toast.success(`Supplier ${result.name} updated`);
      } else {
        void trackEvent({
          action: "supplier_created",
          entityType: "supplier",
          entityId: String(result.id),
          details: { name: result.name, kra_pin: result.tax_id },
          scenario: "procurement",
          context: payload,
        });
        toast.success(`Supplier ${result.name} created`);
      }

      setSupplierDialogOpen(false);
      setPage(1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save supplier");
    }
  };

  const removeSupplier = async (supplier: BackendSupplier) => {
    if (!token) return;
    try {
      await deleteSupplierAction.mutateAsync(String(supplier.id));
      void trackEvent({
        action: "supplier_deleted",
        entityType: "supplier",
        entityId: String(supplier.id),
        details: { name: supplier.name, kra_pin: supplier.kra_pin },
        scenario: "procurement",
        context: { name: supplier.name },
      });
      toast.success(`Supplier ${supplier.name} deleted`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete supplier");
    }
  };

  return (
    <div>
      <PageHeader
        title="Procurement & Suppliers"
        description="Raise purchase orders, receive goods, match supplier invoices and manage credit limits."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportProcurement}>
              <Plus className="mr-2 h-4 w-4" />
              Export XLSX
            </Button>
            <Button variant="outline" className="!text-[#765000] dark:!text-[#f0c36b]" onClick={openCreateSupplier}>
              <Plus className="mr-2 h-4 w-4" />
              New Supplier
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            l: "Draft / Approved",
            v: `${orders.filter((row) => row.status === "Draft").length} / ${orders.filter((row) => row.status === "Approved").length}`,
          },
          { l: "Sent", v: String(orders.filter((row) => row.status === "Sent").length) },
          { l: "Received", v: String(receipts.length) },
          { l: "Suppliers", v: String(suppliers.length) },
        ].map((k) => (
          <Card key={k.l}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.l}</div>
              <div className="mt-1 text-2xl font-bold">{k.v}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <QuietNote
        scenario="procurement"
        contextKey={`${q}-${status}-${sort}-${supplierRows.length}`}
        context={{ q, status, sort, purchaseOrders: orderRows, suppliers: supplierRows }}
        className="mb-4"
      />

      <SupplierHealthSummary suppliers={supplierRows} loading={suppliersLoading} />

      <Tabs
        value={tab}
        onValueChange={setTab}
      >
        <TabsList>
          <TabsTrigger className="!text-[#765000] dark:!text-[#f0c36b]" value="purchase-orders">Purchase Orders</TabsTrigger>
          <TabsTrigger className="!text-[#765000] dark:!text-[#f0c36b]" value="receipts">Goods Receipts</TabsTrigger>
          <TabsTrigger className="!text-[#765000] dark:!text-[#f0c36b]" value="suppliers">Suppliers</TabsTrigger>
        </TabsList>

        <TabsContent value="purchase-orders" className="mt-4">
          <PurchaseOrdersTable
            orders={pagedOrders}
            loading={ordersLoading}
            page={page}
            totalPages={totalPages}
            totalItems={orderRows.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onApprove={(order) => void setOrderStatus(order, "Approved")}
            onReceive={(order) => void receiveOrder(order)}
            query={q}
            onQueryChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            status={status}
            onStatusChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            sort={sort}
            onSortChange={setSort}
          />
        </TabsContent>

        <TabsContent value="receipts" className="mt-4">
          <GoodsReceiptsTable receipts={receipts} />
        </TabsContent>

        <TabsContent value="suppliers" className="mt-4">
          <SupplierDirectory
            suppliers={supplierRows}
            loading={suppliersLoading}
            onCreate={openCreateSupplier}
            onEdit={openEditSupplier}
            onDelete={(supplier) => void removeSupplier(supplier)}
          />
        </TabsContent>
      </Tabs>

      <GoodsReceiptDialog
        open={Boolean(receivingOrder)}
        orderNumber={String(receivingOrder?.po_number || "")}
        lines={receivingLines}
        receivedDate={receivedDate}
        notes={receiptNotes}
        saving={receiptSaving}
        onOpenChange={(open) => {
          if (!open && !receiptSaving) setReceivingOrder(null);
        }}
        onLineChange={(lineId, patch) =>
          setReceivingLines((current) =>
            current.map((line) => (line.po_line_id === lineId ? { ...line, ...patch } : line)),
          )
        }
        onReceivedDateChange={setReceivedDate}
        onNotesChange={setReceiptNotes}
        onSubmit={() => void submitReceipt()}
      />

      {supplierDialogOpen && (
        <SupplierDialog
          open={supplierDialogOpen}
          onOpenChange={setSupplierDialogOpen}
          supplier={supplierEditing}
          paymentTerms={paymentTermsQuery.data ?? EMPTY_ARRAY}
          paymentTermsLoading={paymentTermsQuery.isPending}
          paymentTermsError={paymentTermsQuery.error instanceof Error ? paymentTermsQuery.error.message : null}
          saving={saveSupplierAction.isPending}
          onSubmit={saveSupplier}
        />
      )}
    </div>
  );
}
