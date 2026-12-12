import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BackendCustomer, BackendMasterItem } from "@/lib/api-types";
import { KES } from "@/lib/format";

export type PosCartLine = BackendMasterItem & { quantity: number; unit_price: number };

export function PosCheckoutPanel({
  cart,
  customers,
  customerId,
  paymentMethod,
  amountReceived,
  subtotal,
  tax,
  total,
  change,
  taxPreviewLoading,
  submitting,
  canCheckout,
  onCustomerChange,
  onPaymentMethodChange,
  onAmountReceivedChange,
  onQuantityChange,
  onCheckout,
  splitTenders,
  onSplitTenderChange,
}: {
  cart: PosCartLine[];
  customers: BackendCustomer[];
  customerId: string;
  paymentMethod: string;
  amountReceived: string;
  subtotal: number;
  tax: number;
  total: number;
  change: number;
  taxPreviewLoading: boolean;
  submitting: boolean;
  canCheckout: boolean;
  onCustomerChange: (id: string) => void;
  onPaymentMethodChange: (method: string) => void;
  onAmountReceivedChange: (amount: string) => void;
  onQuantityChange: (id: string, quantity: number) => void;
  onCheckout: () => void;
  splitTenders?: Array<{ payment_method: string; amount: string }>;
  onSplitTenderChange?: (tenders: Array<{ payment_method: string; amount: string }>) => void;
}) {
  return (
    <Card className="h-fit lg:sticky lg:top-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" /> Current sale
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="pos-customer">Customer</Label>
          <select
            data-slot="form-control"
            id="pos-customer"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={customerId}
            onChange={(event) => onCustomerChange(event.target.value)}
          >
            <option value="">Select customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name}</option>
            ))}
          </select>
        </div>
        {splitTenders && onSplitTenderChange && (
          <div className="space-y-2 rounded-md border p-3">
            <p className="text-sm font-medium">Split tender</p>
            {splitTenders.map((tender, index) => (
              <div key={index} className="grid grid-cols-2 gap-2">
                <select className="h-9 rounded-md border px-2 text-sm" value={tender.payment_method}
                  onChange={(event) => onSplitTenderChange(splitTenders.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, payment_method: event.target.value } : row))}>
                  <option value="cash">Cash</option>
                  <option value="mpesa">M-Pesa</option>
                  <option value="card">Card</option>
                  <option value="on_account">On account</option>
                </select>
                <Input type="number" min="0" step="0.01" value={tender.amount}
                  onChange={(event) => onSplitTenderChange(splitTenders.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, amount: event.target.value } : row))} />
              </div>
            ))}
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline"
                onClick={() => onSplitTenderChange([...splitTenders, { payment_method: "card", amount: "" }])}>Add tender</Button>
              {splitTenders.length > 1 && (
                <Button type="button" size="sm" variant="ghost"
                  onClick={() => onSplitTenderChange(splitTenders.slice(0, -1))}>Remove tender</Button>
              )}
            </div>
          </div>
        )}
        <div className="divide-y divide-border rounded-lg border border-border">
          {cart.map((line) => (
            <div key={line.id} className="flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{line.name}</p>
                <p className="text-xs text-muted-foreground">{KES(line.unit_price)} each</p>
              </div>
              <Button
                variant="outline"
                size="icon"
                aria-label={`Decrease quantity for ${line.name}`}
                onClick={() => onQuantityChange(line.id, line.quantity - 1)}
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="w-5 text-center text-sm">{line.quantity}</span>
              <Button
                variant="outline"
                size="icon"
                aria-label={`Increase quantity for ${line.name}`}
                onClick={() => onQuantityChange(line.id, line.quantity + 1)}
              >
                <Plus className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${line.name}`}
                onClick={() => onQuantityChange(line.id, 0)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
          {!cart.length && (
            <p className="p-6 text-center text-sm text-muted-foreground">Add products to start a sale.</p>
          )}
        </div>
        <div className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{KES(subtotal)}</span></div>
          <div className="flex justify-between text-muted-foreground">
            <span>{taxPreviewLoading ? "Calculating tax..." : "Tax"}</span><span>{KES(tax)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{KES(total)}</span></div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pos-payment">Payment method</Label>
          <select
            data-slot="form-control"
            id="pos-payment"
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={paymentMethod}
            onChange={(event) => onPaymentMethodChange(event.target.value)}
          >
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="mobile_money">Mobile money</option>
            <option value="credit">Credit</option>
          </select>
        </div>
        {paymentMethod !== "credit" && (
          <div className="space-y-1.5">
            <Label htmlFor="pos-received">Amount received</Label>
            <Input
              id="pos-received"
              type="number"
              min="0"
              step="0.01"
              value={amountReceived}
              onChange={(event) => onAmountReceivedChange(event.target.value)}
              placeholder={String(total)}
            />
            <p className="text-right text-xs text-muted-foreground">Change: {KES(change)}</p>
          </div>
        )}
        <Button
          className="w-full"
          size="lg"
          disabled={submitting || !cart.length || !canCheckout}
          onClick={onCheckout}
        >
          {submitting
            ? "Processing sale..."
            : !canCheckout
              ? "Checkout permission required"
              : `Complete sale · ${KES(total)}`}
        </Button>
      </CardContent>
    </Card>
  );
}
