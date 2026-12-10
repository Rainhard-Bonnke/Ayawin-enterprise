import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { BackendTaxRate } from "@/lib/api-types";
import { v1Api } from "@/lib/api-v1";
import { useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { toast } from "sonner";
import { vatRateVersionSchema, type VatRateVersionFormValues } from "@/lib/schemas/masterData";
export function TaxSettingsPanel({
  rates,
  token,
}: {
  rates: BackendTaxRate[];
  token: string | null;
}) {
  const vatCodes = Array.from(
    new Set(
      rates
        .filter((rate) => rate.tax_type === "vat" && rate.basis === "percentage")
        .map((rate) => rate.code),
    ),
  );
  const [open, setOpen] = useState(false);
  const initialCode = vatCodes.includes("VAT16") ? "VAT16" : vatCodes[0] || "";
  const rateForCode = (taxCode: string) => {
    const latest = rates
      .filter((row) => row.code === taxCode)
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
    return latest ? String(latest.rate) : taxCode === "VAT0" ? "0" : "16";
  };
  const form = useForm<VatRateVersionFormValues>({
    resolver: zodResolver(vatRateVersionSchema),
    defaultValues: {
      code: initialCode,
      rate: rateForCode(initialCode),
      effective_from: new Date().toISOString().slice(0, 10),
    },
  });
  const code = useWatch({ control: form.control, name: "code" });
  const createRateVersionAction = useAction({
    mutationFn: (body: Parameters<typeof v1Api.master.createTaxRateVersion>[1]) =>
      v1Api.master.createTaxRateVersion(token!, body),
    invalidate: [queryKeys.masterData.list("tax")],
  });

  const openForm = () => {
    form.reset({
      code: initialCode,
      rate: rateForCode(initialCode),
      effective_from: new Date().toISOString().slice(0, 10),
    });
    setOpen(true);
  };

  const save = async (values: VatRateVersionFormValues) => {
    if (!token) return;
    try {
      await createRateVersionAction.mutateAsync({
        code: values.code,
        name: `${values.code} ${Number(values.rate)}%`,
        rate: Number(values.rate),
        tax_type: "vat",
        basis: "percentage",
        effective_from: values.effective_from,
      });
      toast.success(
        `${values.code} ${Number(values.rate)}% saved from ${values.effective_from}; prior rate history was retained.`,
      );
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save tax rate");
    }
  };

  return (
    <Card className="rounded-2xl border-border/70 shadow-sm">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">VAT rate history</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Add a dated rate version instead of changing a rate already used on an invoice. Item
              Master assigns products to standard, zero-rated, or exempt treatment. Ask accounts to
              confirm classification and effective dates before saving.
            </p>
          </div>
          <Button onClick={openForm} disabled={!vatCodes.length}>
            Add effective rate
          </Button>
        </div>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-190 text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Tax code</th>
                <th className="px-3 py-3 text-right">Rate</th>
                <th className="px-3 py-3">Effective period</th>
                <th className="px-3 py-3">Used by tax groups</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="px-3 py-3">
                    <div className="font-mono text-xs">{row.code}</div>
                    <div className="text-xs text-muted-foreground">{row.name}</div>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {Number(row.rate).toLocaleString()}{" "}
                    {row.basis === "percentage" ? "%" : row.basis}
                  </td>
                  <td className="px-3 py-3">
                    {row.effective_from} – {row.effective_to || "No end date"}
                  </td>
                  <td className="px-3 py-3">{row.tax_groups.join(", ") || "Not assigned"}</td>
                </tr>
              ))}
              {!rates.length && (
                <tr>
                  <td colSpan={4} className="px-3 py-10 text-center text-muted-foreground">
                    No tax rates are configured. Apply the latest ERP database migration and reload.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          This screen configures VAT only. Excise duty calculations, KRA eTIMS submission, and
          tax-return reconciliation are separate unfinished workflows.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add effective VAT rate</DialogTitle>
              <DialogDescription>
                The previous rate will end the day before this date. Existing order and invoice
                lines keep their tax snapshots.
              </DialogDescription>
            </DialogHeader>
            <form className="space-y-3" onSubmit={form.handleSubmit(save)}>
              <div className="space-y-1.5">
                <Label>Tax code</Label>
                <Select
                  value={code}
                  onValueChange={(value) => {
                    form.setValue("code", value, { shouldValidate: true });
                    form.setValue("rate", rateForCode(value), { shouldValidate: true });
                  }}
                >
                  <SelectTrigger aria-label="Tax code">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {vatCodes.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.code && <p role="alert">{form.formState.errors.code.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Rate (%)</Label>
                <Input
                  type="number"
                  aria-label="Rate (%)"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.watch("rate")}
                  onChange={(event) => form.setValue("rate", event.target.value, { shouldValidate: true })}
                />
                {form.formState.errors.rate && <p role="alert">{form.formState.errors.rate.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Effective from</Label>
                <Input
                  type="date"
                  aria-label="Effective from"
                  value={form.watch("effective_from")}
                  onChange={(event) => form.setValue("effective_from", event.target.value, { shouldValidate: true })}
                />
                {form.formState.errors.effective_from && <p role="alert">{form.formState.errors.effective_from.message}</p>}
              </div>
              <p className="text-xs text-muted-foreground">
                The selected code is configured as {code === "VAT0" ? "zero-rated" : "standard VAT"}
                .
              </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createRateVersionAction.isPending}>
                {createRateVersionAction.isPending ? "Saving…" : "Save rate version"}
              </Button>
            </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
