import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BackendSupplier } from "@/lib/api-types";
import { DocumentAttachmentsPanel } from "@/components/DocumentAttachmentsPanel";
import {
  procurementSupplierSchema,
  type ProcurementSupplierFormValues,
} from "@/features/procurement/hooks/supplierForm";

export type SupplierPaymentTerm = { id: string; code: string; name: string };

export function SupplierDialog({
  open,
  onOpenChange,
  supplier,
  paymentTerms,
  paymentTermsLoading,
  paymentTermsError,
  saving,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplier: BackendSupplier | null;
  paymentTerms: SupplierPaymentTerm[];
  paymentTermsLoading: boolean;
  paymentTermsError: string | null;
  saving: boolean;
  onSubmit: (values: ProcurementSupplierFormValues) => Promise<void>;
}) {
  const defaultTermId =
    paymentTerms.find((term) => term.code === "NET30")?.id ?? paymentTerms[0]?.id ?? "";
  const form = useForm<ProcurementSupplierFormValues>({
    resolver: zodResolver(procurementSupplierSchema),
    defaultValues: {
      name: supplier?.name ?? "",
      kra_pin: supplier?.kra_pin ?? "",
      contact: supplier?.contact ?? "",
      email: supplier?.email ?? "",
      phone: supplier?.phone ?? "",
      payment_terms_id: supplier?.payment_terms_id ?? defaultTermId,
      credit_limit: Number(supplier?.credit_limit ?? 0).toFixed(2),
    },
  });

  const setValue = (field: keyof ProcurementSupplierFormValues, value: string) => {
    form.setValue(field, value, { shouldDirty: true, shouldValidate: true });
  };

  const error = (field: keyof ProcurementSupplierFormValues) =>
    form.formState.errors[field]?.message;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>{supplier ? "Edit Supplier" : "New Supplier"}</DialogTitle>
            <DialogDescription>
              Maintain supplier KRA details, payment terms, and credit limits.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <SupplierField
              id="supplier-name"
              label="Supplier Name"
              value={form.watch("name")}
              onChange={(value) => setValue("name", value)}
              error={error("name")}
            />
            <SupplierField
              id="supplier-kra-pin"
              label="KRA PIN"
              value={form.watch("kra_pin")}
              onChange={(value) => setValue("kra_pin", value)}
              error={error("kra_pin")}
            />
            <SupplierField
              id="supplier-contact"
              label="Contact"
              value={form.watch("contact")}
              onChange={(value) => setValue("contact", value)}
              error={error("contact")}
            />
            <SupplierField
              id="supplier-email"
              label="Email"
              value={form.watch("email")}
              onChange={(value) => setValue("email", value)}
              error={error("email")}
            />
            <SupplierField
              id="supplier-phone"
              label="Phone"
              value={form.watch("phone")}
              onChange={(value) => setValue("phone", value)}
              error={error("phone")}
            />
            <div className="space-y-1.5">
              <Label htmlFor="supplier-payment-terms">Payment Terms</Label>
              <Select
                value={form.watch("payment_terms_id") || undefined}
                onValueChange={(value) => setValue("payment_terms_id", value)}
                disabled={paymentTermsLoading}
              >
                <SelectTrigger id="supplier-payment-terms" aria-label="Payment Terms">
                  <SelectValue placeholder={paymentTermsLoading ? "Loading terms…" : "No terms selected"} />
                </SelectTrigger>
                <SelectContent>
                  {paymentTerms.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {paymentTermsError && <p role="alert">{paymentTermsError}</p>}
            </div>
            <SupplierField
              id="supplier-credit-limit"
              label="Credit Limit"
              type="number"
              value={form.watch("credit_limit")}
              onChange={(value) => setValue("credit_limit", value)}
              error={error("credit_limit")}
            />
          </div>
          {supplier?.id && (
            <div className="py-2">
              <DocumentAttachmentsPanel documentType="supplier" documentId={String(supplier.id)} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || form.formState.isSubmitting}>
              {saving || form.formState.isSubmitting
                ? "Saving…"
                : supplier
                  ? "Save Changes"
                  : "Create Supplier"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SupplierField({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} />
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
