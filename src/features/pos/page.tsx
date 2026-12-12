import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { KES } from "@/lib/format";
import { canPerformSalesAction } from "@/lib/rbac";
import type { BackendCustomer, BackendMasterItem, BackendWarehouse } from "@/lib/api-types";
import {
  normalizeMasterCustomer,
  normalizeMasterItem,
  normalizeMasterWarehouse,
  v1Api,
} from "@/lib/api-v1";
import { useSalesWorkflow } from "@/features/sales/hooks/useSalesWorkflow";
import { toast } from "sonner";
import { posCheckoutSchema } from "@/lib/schemas/sales";
import { EMPTY_ARRAY, useList, useDocument } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { PosCheckoutPanel, type PosCartLine } from "./components/PosCheckoutPanel";

async function queueOfflinePosSale(payload: Record<string, unknown>) {
  if (typeof indexedDB === "undefined") throw new Error("IndexedDB is unavailable");
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ayawin-pos", 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("offline-sales", { keyPath: "idempotency_key" });
      store.createIndex("sync_status", "sync_status");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const idempotencyKey = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `pos-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("offline-sales", "readwrite");
    transaction.objectStore("offline-sales").put({
      idempotency_key: idempotencyKey,
      payload,
      sync_status: "pending",
      fiscalisation_status: "pending",
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
  return idempotencyKey;
}

export function PosPage() {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const {
    createInvoiceFromSalesOrder,
    createSalesOrder,
    confirmSalesOrder,
    cancelSalesOrder,
    createSalesPickList,
    confirmSalesPickList,
    dispatchSalesOrder,
    paySalesInvoice,
    downloadReceiptPdf,
    printReceiptPdf,
  } = useSalesWorkflow();
  const canCheckout = [
    "sales.order.create",
    "sales.delivery.post",
    "sales.invoice.create",
    "sales.receipt.create",
  ].every((permission) =>
    canPerformSalesAction(
      user,
      permission as
        | "sales.order.create"
        | "sales.delivery.post"
        | "sales.invoice.create"
        | "sales.receipt.create",
    ),
  );
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [search, setSearch] = useUrlSearchParam("q", "");
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [splitTenders, setSplitTenders] = useState<Array<{ payment_method: string; amount: string }>>([
    { payment_method: "cash", amount: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [lastSale, setLastSale] = useState<{
    invoiceId: string;
    invoiceNo: string;
    orderId: string;
    total: number;
    change: number;
  } | null>(null);
  const [heldSales, setHeldSales] = useState<Array<{ id: string; cart: PosCartLine[]; customerId: string }>>([]);
  const [tillSessionId, setTillSessionId] = useState("");

  const setupQuery = useList(
    queryKeys.inventory.posSetup(),
    async ({ signal }) => {
      const [customerRows, warehouseRows] = await Promise.all([
        v1Api.master.customers(token!, undefined, signal),
        v1Api.master.warehouses(token!, signal),
      ]);
      return {
        customers: customerRows.map(normalizeMasterCustomer) as BackendCustomer[],
        warehouses: warehouseRows.map(normalizeMasterWarehouse) as BackendWarehouse[],
      };
    },
    { enabled: Boolean(token) },
  );
  const catalogQuery = useList(
    queryKeys.inventory.posCatalog(search.trim()),
    async ({ signal }) =>
      (await v1Api.master.items(token!, 60, signal, search.trim()))
        .map(normalizeMasterItem)
        .filter((item) => item.is_active) as BackendMasterItem[],
    { enabled: Boolean(token) },
  );
  const items = catalogQuery.data ?? EMPTY_ARRAY;
  const customers = setupQuery.data?.customers ?? [];
  const warehouses = setupQuery.data?.warehouses ?? [];
  const loading = setupQuery.isPending || catalogQuery.isPending;
  const searching = catalogQuery.isFetching && !catalogQuery.isPending;
  const taxPreviewLines = cart.map((line) => ({
    item_id: line.id,
    quantity: line.quantity,
    unit_price: line.unit_price,
  }));
  const taxPreviewQuery = useDocument(
    queryKeys.sales.posTaxPreview(taxPreviewLines),
    ({ signal }) => v1Api.sales.taxPreview(token!, taxPreviewLines, undefined, signal),
    { enabled: Boolean(token) && taxPreviewLines.length > 0 },
  );
  const taxPreview = taxPreviewQuery.data ?? null;
  const taxPreviewLoading = taxPreviewQuery.isFetching;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) =>
        `${item.item_code} ${item.name} ${item.barcode || ""}`.toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [items, search]);

  const subtotal = taxPreview?.subtotal ?? 0;
  const tax = taxPreview?.tax_amount ?? 0;
  const total = taxPreview?.total_amount ?? 0;
  const received = Number(amountReceived || 0);
  const change = Math.max(0, received - total);

  const addItem = (item: BackendMasterItem) => {
    setLastSale(null);
    setCart((current) => {
      const existing = current.find((line) => line.id === item.id);
      if (existing)
        return current.map((line) =>
          line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line,
        );
      return [
        ...current,
        {
          ...item,
          quantity: 1,
          unit_price: Math.max(item.standard_cost * 1.4, item.standard_cost),
        },
      ];
    });
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) setCart((current) => current.filter((line) => line.id !== id));
    else
      setCart((current) => current.map((line) => (line.id === id ? { ...line, quantity } : line)));
  };

  const completeSale = async () => {
    if (!token) return;
    if (!canCheckout) {
      toast.error("Your role is missing a permission required to complete POS checkout.");
      return;
    }
    const validation = posCheckoutSchema.safeParse({
      customer_id: customerId,
      warehouse_id: String(warehouses[0]?.id || ""),
      order_date: new Date().toISOString().slice(0, 10),
      required_date: new Date().toISOString().slice(0, 10),
      payment_method: paymentMethod,
      amount_received: Number(amountReceived || 0),
      lines: cart.map((line) => ({
        item_id: line.id,
        quantity: line.quantity,
        unit_price: line.unit_price,
      })),
    });
    if (!validation.success) {
      toast.error(
        validation.error.issues[0]?.message || "Please fix the sale details before continuing.",
      );
      return;
    }
    if (!token || !customerId || !warehouses[0]?.id || !cart.length) {
      toast.error("Select a customer, warehouse, and at least one item.");
      return;
    }
    if (paymentMethod === "cash" && received < total) {
      toast.error("Amount received is less than the sale total.");
      return;
    }
    if (!taxPreview || taxPreviewLoading) {
      toast.error("Wait for the tax calculation to finish before completing this sale.");
      return;
    }

    setSubmitting(true);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const idempotencyKey = await queueOfflinePosSale({
          customer_id: customerId,
          warehouse_id: String(warehouses[0].id),
          cart,
          payment_method: paymentMethod,
          split_tenders: splitTenders,
          amount_received: received,
          total,
        });
        if (token) {
          try {
            await v1Api.sales.posOfflineQueue(token, {
              idempotency_key: idempotencyKey,
              payload: { customer_id: customerId, cart, split_tenders: splitTenders, total },
            }, idempotencyKey);
          } catch {
            // IndexedDB remains the durable offline queue until sync succeeds.
          }
        }
        setCart([]);
        setAmountReceived("");
        toast.success("Offline sale queued; fiscalisation remains pending");
        setSubmitting(false);
        return;
      }
      const order = await createSalesOrder(token, {
        customer_id: customerId,
        warehouse_id: String(warehouses[0].id),
        order_date: new Date().toISOString().slice(0, 10),
        required_date: new Date().toISOString().slice(0, 10),
        notes: `POS sale by ${user?.username || "operator"}`,
        lines: cart.map((line) => ({
          item_id: line.id,
          quantity: line.quantity,
          unit_price: line.unit_price,
        })),
      });
      const saleTotal = order.total;
      if (paymentMethod === "cash" && received < saleTotal) {
        await cancelSalesOrder(token, order.internal_id, "Cash tender below recalculated sale total");
        throw new Error(
          "The ERP recalculated tax and cash received is below the sale total. The draft order was cancelled; review the amount and try again.",
        );
      }
      const confirmed = await confirmSalesOrder(token, order.internal_id);
      if (!confirmed.ok)
        throw new Error(
          confirmed.reason === "atp_failed"
            ? "Insufficient stock for this sale."
            : "Sale failed credit validation.",
        );
      const pickList = await createSalesPickList(token, order.internal_id);
      await confirmSalesPickList(
        token,
        pickList.id,
        pickList.lines.map((line) => ({
          pick_list_line_id: String(line.id),
          quantity_picked: Number(line.quantity_to_pick),
        })),
      );
      await dispatchSalesOrder(token, order.internal_id, pickList.id);
      const invoice = await createInvoiceFromSalesOrder(token, order.internal_id);
      if (paymentMethod !== "credit") {
        await paySalesInvoice(token, invoice.invoice_id, {
          amount: saleTotal,
          reference_no: `POS-${order.id}`,
          notes: `${paymentMethod} payment`,
        });
      }
      const splitPayload = splitTenders
        .map((tender) => ({ payment_method: tender.payment_method, amount: Number(tender.amount || 0) }))
        .filter((tender) => tender.amount > 0);
      if (splitPayload.length > 1) {
        await v1Api.sales.posTenders(token, {
          receipt_id: null,
          sales_order_id: order.internal_id,
          tenders: splitPayload,
        }, crypto.randomUUID());
      }
      setLastSale({
        invoiceId: invoice.invoice_id,
        invoiceNo: invoice.invoice_no,
        orderId: order.id,
        total: saleTotal,
        change: Math.max(0, received - saleTotal),
      });
      setCart([]);
      setAmountReceived("");
      toast.success(`Sale ${order.id} completed`);
      try {
        await Promise.all([
          downloadReceiptPdf(token, invoice.invoice_no),
          printReceiptPdf(token, invoice.invoice_no),
        ]);
        toast.success(`Receipt ${invoice.invoice_no} downloaded and ready to print`);
      } catch (receiptError) {
        toast.error(
          receiptError instanceof Error
            ? receiptError.message
            : "Sale completed, but receipt printing failed",
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete sale");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Loading POS catalog...
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Point of sale
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Fast checkout</h1>
          <p className="text-sm text-muted-foreground">Live stock-aware sales terminal</p>
        </div>
        <Button variant="outline" onClick={() => navigate({ to: "/login" })}>
          Exit POS
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={!cart.length}
            onClick={() => {
              setHeldSales((current) => [...current, {
                id: `HOLD-${Date.now()}`,
                cart,
                customerId,
              }]);
              setCart([]);
              toast.success("Sale held");
            }}>Hold sale</Button>
          <Button type="button" variant="outline" disabled={!heldSales.length}
            onClick={() => {
              const held = heldSales.at(-1);
              if (!held) return;
              setCart(held.cart);
              setCustomerId(held.customerId);
              setHeldSales((current) => current.slice(0, -1));
              toast.success("Held sale recalled");
            }}>Recall sale</Button>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <Button type="button" size="sm" variant="outline" disabled={!token}
            onClick={async () => {
              try {
                const session = await v1Api.sales.openPosTill(token!, 0);
                setTillSessionId(String(session.id));
                toast.success("Till session opened");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Unable to open till");
              }
            }}>Open till</Button>
          {(["cash_drop","paid_in","paid_out"] as const).map((movement) => (
            <Button type="button" size="sm" variant="outline" key={movement} disabled={!tillSessionId}
              onClick={async () => {
                const amount = Number(window.prompt(`Enter ${movement.replace("_"," ")} amount`) || 0);
                if (!amount) return;
                try {
                  await v1Api.sales.posTillMovement(token!, tillSessionId, { movement_type: movement, amount });
                  toast.success(`${movement.replace("_"," ")} recorded`);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Unable to record till movement");
                }
              }}>{movement.replace("_"," ")}</Button>
          ))}
          {(["x","z","till_count","shift_handover"] as const).map((report) => (
            <Button type="button" size="sm" variant="outline" key={report} disabled={!tillSessionId}
              onClick={async () => {
                try {
                  await v1Api.sales.posTillReport(token!, tillSessionId, report, 0);
                  toast.success(`${report.toUpperCase()} report generated`);
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Unable to generate report");
                }
              }}>{report === "x" ? "X report" : report === "z" ? "Z report" : report === "till_count" ? "Till count" : "Shift handover"}</Button>
          ))}
        </CardContent>
      </Card>

      {lastSale && (
        <Card className="border-success/40 bg-success/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <Receipt className="h-5 w-5 text-success" />
              <div>
                <p className="font-semibold">Sale completed</p>
                <p className="text-sm text-muted-foreground">
                  Receipt {lastSale.invoiceNo} · Change {KES(lastSale.change)}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => token && void downloadReceiptPdf(token, lastSale.invoiceNo)}
              >
                Download receipt
              </Button>
              <Button
                variant="outline"
                onClick={() => token && void printReceiptPdf(token, lastSale.invoiceNo)}
              >
                Print receipt
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="space-y-3">
            <CardTitle>Products</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search name, code, or barcode"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {searching && (
                <span className="absolute right-3 top-2.5 h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-primary" />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addItem(item)}
                  className="rounded-lg border border-border bg-card p-4 text-left transition hover:border-primary hover:bg-accent"
                >
                  <p className="text-xs text-muted-foreground">{item.item_code}</p>
                  <p className="mt-1 font-medium">{item.name}</p>
                  <p className="mt-3 text-sm font-semibold text-primary">
                    {KES(Math.max(item.standard_cost * 1.4, item.standard_cost))}
                  </p>
                </button>
              ))}
            </div>
            {!filteredItems.length && (
              <p className="py-10 text-center text-sm text-muted-foreground">No products found.</p>
            )}
          </CardContent>
        </Card>

        <PosCheckoutPanel
          cart={cart}
          customers={customers}
          customerId={customerId}
          paymentMethod={paymentMethod}
          amountReceived={amountReceived}
          subtotal={subtotal}
          tax={tax}
          total={total}
          change={change}
          taxPreviewLoading={taxPreviewLoading}
          submitting={submitting}
          canCheckout={canCheckout}
          onCustomerChange={setCustomerId}
          onPaymentMethodChange={setPaymentMethod}
          onAmountReceivedChange={setAmountReceived}
          onQuantityChange={updateQuantity}
          onCheckout={() => void completeSale()}
          splitTenders={splitTenders}
          onSplitTenderChange={setSplitTenders}
        />      </div>
    </div>
  );
}
