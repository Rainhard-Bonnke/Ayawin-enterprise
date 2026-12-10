import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { KES } from "@/lib/format";
import type { BackendCustomer, BackendSupplier } from "@/lib/api-types";
import { masterCreate, masterDelete, masterUpdate } from "@/lib/api-v1";
import { toast } from "sonner";
import { MasterDataField as Field } from "@/features/master-data/components/MasterDataField";
import {
  buildMasterPartyPayload,
  masterPartyFormSchema,
  type MasterPartyFormValues,
} from "@/features/master-data/hooks/masterPartyForm";

const emptyForm: MasterPartyFormValues = {
  name: "",
  kra_pin: "",
  email: "",
  contact: "",
  location: "",
  credit_limit: "0.00",
};

export function PartyPanel({
  kind,
  loading,
  rows,
  token,
  onSaved,
}: {
  kind: "customer" | "supplier";
  loading: boolean;
  rows: (BackendCustomer | BackendSupplier)[];
  token: string | null;
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<(BackendCustomer | BackendSupplier) | null>(null);
  const form = useForm<MasterPartyFormValues>({
    resolver: zodResolver(masterPartyFormSchema),
    defaultValues: emptyForm,
  });
  const isCustomer = kind === "customer";

  const openNew = () => {
    setEditing(null);
    form.reset(emptyForm);
    setOpen(true);
  };

  const openEdit = (row: BackendCustomer | BackendSupplier) => {
    setEditing(row);
    form.reset({
      name: row.name,
      kra_pin: row.kra_pin,
      email: row.email || "",
      contact: row.contact || ("phone" in row ? row.phone : "") || "",
      location: ("location" in row ? row.location : "") || "",
      credit_limit: Number(row.credit_limit).toFixed(2),
    });
    setOpen(true);
  };

  const save = async (values: MasterPartyFormValues) => {
    if (!token) return;
    try {
      if (editing) {
        if (kind === "customer") {
          const payload = buildMasterPartyPayload("customer", values);
          await masterUpdate(token, "customers", String(editing.id), {
            name: payload.name,
            tax_id: payload.tax_id,
            email: payload.email,
            phone: payload.phone,
            credit_limit: payload.credit_limit,
          });
        } else {
          const payload = buildMasterPartyPayload("supplier", values);
          await masterUpdate(token, "vendors", String(editing.id), {
            name: payload.name,
            tax_id: payload.tax_id,
            contact_name: payload.contact_name,
            email: payload.email,
            phone: payload.phone,
            credit_limit: payload.credit_limit,
          });
        }
        toast.success(`${isCustomer ? "Customer" : "Supplier"} updated`);
      } else {
        if (kind === "customer") {
          await masterCreate(token, "customers", buildMasterPartyPayload("customer", values));
        } else {
          await masterCreate(token, "vendors", buildMasterPartyPayload("supplier", values));
        }
        toast.success(`${isCustomer ? "Customer" : "Supplier"} created`);
      }
      setOpen(false);
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const remove = async (row: BackendCustomer | BackendSupplier) => {
    if (!token) return;
    await masterDelete(token, isCustomer ? "customers" : "vendors", String(row.id));
    toast.success(`${isCustomer ? "Customer" : "Supplier"} deleted`);
    await onSaved();
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex justify-end">
          <Button onClick={openNew}>
            <Plus className="mr-2 h-4 w-4" />
            Add {isCustomer ? "customer" : "supplier"}
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <form onSubmit={form.handleSubmit(save)}>
                <DialogHeader>
                  <DialogTitle>
                    {editing ? "Edit" : "New"} {isCustomer ? "customer" : "supplier"}
                  </DialogTitle>
                  <DialogDescription>Stored in the live ERP master data database.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2 sm:grid-cols-2">
                <Field
                  label="Legal name"
                  value={form.watch("name")}
                  onChange={(value) => void form.setValue("name", value, { shouldValidate: true })}
                />
                {form.formState.errors.name && <p role="alert">{form.formState.errors.name.message}</p>}
                <Field
                  label="Tax ID / KRA PIN"
                  value={form.watch("kra_pin")}
                  disabled={!!editing}
                  onChange={(value) => void form.setValue("kra_pin", value, { shouldValidate: true })}
                />
                {form.formState.errors.kra_pin && <p role="alert">{form.formState.errors.kra_pin.message}</p>}
                <Field
                  label="Email"
                  value={form.watch("email")}
                  onChange={(value) => void form.setValue("email", value, { shouldValidate: true })}
                />
                {form.formState.errors.email && <p role="alert">{form.formState.errors.email.message}</p>}
                <Field
                  label={isCustomer ? "Contact" : "Phone"}
                  value={form.watch("contact")}
                  onChange={(value) => void form.setValue("contact", value, { shouldValidate: true })}
                />
                {form.formState.errors.contact && <p role="alert">{form.formState.errors.contact.message}</p>}
                {isCustomer && (
                  <Field
                    label="City / location"
                    value={form.watch("location")}
                    onChange={(value) => void form.setValue("location", value, { shouldValidate: true })}
                  />
                )}
                <Field
                  label="Credit limit"
                  value={form.watch("credit_limit")}
                  onChange={(value) => void form.setValue("credit_limit", value, { shouldValidate: true })}
                />
                {form.formState.errors.credit_limit && <p role="alert">{form.formState.errors.credit_limit.message}</p>}
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Save</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Tax ID</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Credit limit</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="font-mono text-xs">{row.kra_pin}</TableCell>
                  <TableCell>{row.email || row.contact || row.phone || "—"}</TableCell>
                  <TableCell>{KES(row.credit_limit)}</TableCell>
                  <TableCell className="space-x-1 text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <ConfirmActionDialog
                      title={`Delete ${isCustomer ? "customer" : "supplier"}?`}
                      description="This record will be removed from active master data."
                      confirmLabel="Delete"
                      onConfirm={() => remove(row)}
                    >
                      <Button variant="ghost" size="sm" className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </ConfirmActionDialog>
                  </TableCell>
                </TableRow>
              ))
            )}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  No {isCustomer ? "customers" : "suppliers"} found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
