import type { Dispatch, SetStateAction } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KES } from "@/lib/format";
import type { BackendSupplier, SupplierBill } from "@/lib/api-types";
import type { SupplierPaymentFormValues } from "@/lib/schemas/payables";

type AccountOption = Record<string, unknown>;

type SupplierPaymentFormProps = {
  open: boolean;
  form: UseFormReturn<SupplierPaymentFormValues>;
  suppliers: BackendSupplier[];
  accounts: AccountOption[];
  supplierBills: SupplierBill[];
  paymentAmount: number;
  paymentVendorId: string;
  setPaymentVendorId: (value: string) => void;
  paymentAllocations: Record<string, number>;
  setPaymentAllocations: Dispatch<SetStateAction<Record<string, number>>>;
  bankAccountId: string;
  setBankAccountId: (value: string) => void;
  paymentDate: string;
  setPaymentDate: (value: string) => void;
  paymentReference: string;
  setPaymentReference: (value: string) => void;
  supplierResidency: "resident" | "non_resident";
  canEditResidency: boolean;
  setSupplierResidency: (value: "resident" | "non_resident") => void;
  residencyEvidence: string;
  setResidencyEvidence: (value: string) => void;
  residencySaving: boolean;
  saveSupplierResidency: () => Promise<void>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: SupplierPaymentFormValues) => void;
};

export function SupplierPaymentForm({
  open,
  form,
  suppliers,
  accounts,
  supplierBills,
  paymentAmount,
  paymentVendorId,
  setPaymentVendorId,
  paymentAllocations,
  setPaymentAllocations,
  bankAccountId,
  setBankAccountId,
  paymentDate,
  setPaymentDate,
  paymentReference,
  setPaymentReference,
  supplierResidency,
  canEditResidency,
  setSupplierResidency,
  residencyEvidence,
  setResidencyEvidence,
  residencySaving,
  saveSupplierResidency,
  saving,
  onClose,
  onSubmit,
}: SupplierPaymentFormProps) {
  const paymentMethod = form.watch("payment_method");
  if (!open) return null;

  return (
    <Card className="rounded-2xl border-primary/20 shadow-sm">
      <CardContent className="p-5">
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div>
            <h2 className="font-semibold">Prepare supplier payment</h2>
            <p className="text-sm text-muted-foreground">
              Allocate the payment to posted bills. Posting creates the bank and payable journal
              and updates bill balances.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="ap-payment-supplier">Supplier</Label>
              <select
                id="ap-payment-supplier"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={paymentVendorId}
                onChange={(event) => {
                  setPaymentVendorId(event.target.value);
                  setPaymentAllocations({});
                  form.setValue("vendor_id", event.target.value, { shouldDirty: true, shouldValidate: true });
                  form.setValue("allocations", [], { shouldDirty: true, shouldValidate: true });
                }}
              >
                <option value="">Choose supplier</option>
                {suppliers.map((supplier) => (
                  <option key={String(supplier.id)} value={supplier.id}>{supplier.name}</option>
                ))}
              </select>
            </div>
            {paymentVendorId && canEditResidency && (
              <div className="space-y-2 sm:col-span-2 lg:col-span-4">
                <Label>Supplier tax residency</Label>
                <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={supplierResidency}
                    onChange={(event) => setSupplierResidency(event.target.value as "resident" | "non_resident")}
                  >
                    <option value="resident">Resident</option>
                    <option value="non_resident">Non-resident</option>
                  </select>
                  <Input
                    value={residencyEvidence}
                    onChange={(event) => setResidencyEvidence(event.target.value)}
                    placeholder="Evidence reference (KRA PIN / residency document)"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={residencySaving || !residencyEvidence.trim()}
                    onClick={() => void saveSupplierResidency()}
                  >
                    {residencySaving ? "Saving…" : "Record residency"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Current record: {suppliers.find((supplier) => String(supplier.id) === paymentVendorId)?.tax_residency || "not recorded"}
                </p>
              </div>
            )}
            {paymentVendorId && !canEditResidency && (
              <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
                Supplier tax residency: {suppliers.find((supplier) => String(supplier.id) === paymentVendorId)?.tax_residency || "not recorded"}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="ap-payment-bank">Pay from</Label>
              <select
                id="ap-payment-bank"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={bankAccountId}
                onChange={(event) => {
                  setBankAccountId(event.target.value);
                  form.setValue("bank_account_id", event.target.value, { shouldDirty: true, shouldValidate: true });
                }}
              >
                <option value="">Choose bank or cash account</option>
                {accounts.filter((account) => account.account_type === "asset" && String(account.account_code).startsWith("11"))
                  .map((account) => (
                    <option key={String(account.id)} value={String(account.id)}>
                      {String(account.account_code)} · {String(account.account_name)}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-payment-method">Payment method</Label>
              <select
                id="ap-payment-method"
                required
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                {...form.register("payment_method")}
              >
                <option value="bank">Bank transfer</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-payment-date">Payment date</Label>
              <Input
                id="ap-payment-date"
                required
                type="date"
                value={paymentDate}
                onChange={(event) => {
                  setPaymentDate(event.target.value);
                  form.setValue("payment_date", event.target.value, { shouldDirty: true, shouldValidate: true });
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ap-payment-reference">{paymentMethod === "cheque" ? "Cheque number" : "Bank reference"}</Label>
              <Input
                id="ap-payment-reference"
                value={paymentReference}
                onChange={(event) => {
                  setPaymentReference(event.target.value);
                  form.setValue("reference_no", event.target.value, { shouldDirty: true, shouldValidate: true });
                }}
              />
            </div>
          </div>
          <div className="space-y-2">
            {supplierBills.map((bill) => {
              const allocationIndex = supplierBills.findIndex((candidate) => candidate.id === bill.id);
              const allocationError = form.formState.errors.allocations?.[allocationIndex]?.amount?.message;
              return (
                <div key={bill.id} className="grid items-center gap-2 rounded-lg border border-border/70 p-3 sm:grid-cols-[1fr_auto_auto]">
                  <div className="text-sm">
                    <span className="font-medium">{bill.supplier_invoice_no}</span>
                    <span className="ml-2 text-muted-foreground">Due {String(bill.due_date).slice(0, 10)}</span>
                  </div>
                  <div className="text-sm text-muted-foreground">Balance {KES(Number(bill.balance_due))}</div>
                  <Input
                    aria-label={`Amount allocated to ${bill.supplier_invoice_no}`}
                    className="sm:w-40"
                    type="number"
                    min="0"
                    max={bill.balance_due}
                    step="0.01"
                    value={paymentAllocations[bill.id] || ""}
                    onChange={(event) => {
                      const updated = { ...paymentAllocations, [bill.id]: Number(event.target.value) };
                      setPaymentAllocations(updated);
                      form.setValue("allocations", Object.entries(updated)
                        .filter(([, amount]) => amount > 0)
                        .map(([bill_id, amount]) => ({ bill_id, amount })), { shouldDirty: true, shouldValidate: true });
                    }}
                    placeholder="Allocate amount"
                  />
                  {allocationError && <p role="alert" className="text-xs text-destructive">{allocationError}</p>}
                </div>
              );
            })}
            {paymentVendorId && supplierBills.length === 0 && (
              <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                This supplier has no posted bills with an outstanding balance.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <div className="text-right text-sm">Payment total <span className="ml-2 font-semibold">{KES(paymentAmount)}</span></div>
            <Button type="submit" disabled={saving || paymentAmount <= 0 || !supplierBills.length}>
              {saving ? "Saving…" : "Create payment draft"}
            </Button>
          </div>
          {form.formState.errors.root?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.root.message}</p>}
          {form.formState.errors.allocations?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.allocations.message}</p>}
          {form.formState.errors.vendor_id?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.vendor_id.message}</p>}
          {form.formState.errors.bank_account_id?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.bank_account_id.message}</p>}
          {form.formState.errors.payment_date?.message && <p role="alert" className="text-sm text-destructive">{form.formState.errors.payment_date.message}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
