import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import type { BackendWarehouse } from "@/lib/api-types";
import { masterCreate, masterDelete, masterUpdate } from "@/lib/api-v1";
import { toast } from "sonner";
import { MasterDataField as Field } from "@/features/master-data/components/MasterDataField";
import {
  buildMasterWarehousePayload,
  masterWarehouseFormSchema,
  type MasterWarehouseFormValues,
} from "@/features/master-data/hooks/masterWarehouseForm";

const emptyForm: MasterWarehouseFormValues = {
  code: "",
  name: "",
  address_line1: "",
  city: "",
  manager_name: "",
  phone: "",
};

export function WarehousesPanel({
  loading,
  rows,
  token,
  onSaved,
}: {
  loading: boolean;
  rows: BackendWarehouse[];
  token: string | null;
  onSaved: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BackendWarehouse | null>(null);
  const form = useForm<MasterWarehouseFormValues>({
    resolver: zodResolver(masterWarehouseFormSchema),
    defaultValues: emptyForm,
  });

  const openNew = () => {
    setEditing(null);
    form.reset(emptyForm);
    setOpen(true);
  };

  const openEdit = (row: BackendWarehouse) => {
    setEditing(row);
    form.reset({
      code: row.code || "",
      name: row.name,
      address_line1: row.address,
      city: row.city || "",
      manager_name: row.manager || "",
      phone: row.phone || "",
    });
    setOpen(true);
  };

  const save = async (values: MasterWarehouseFormValues) => {
    if (!token) return;
    try {
      const body = buildMasterWarehousePayload(values);
      if (editing) {
        await masterUpdate(token, "warehouses", String(editing.id), body);
        toast.success("Warehouse updated");
      } else {
        await masterCreate(token, "warehouses", body);
        toast.success("Warehouse created");
      }
      setOpen(false);
      await onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex justify-end">
          <Button
            onClick={() => {
              openNew();
              setOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add warehouse
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <form onSubmit={form.handleSubmit(save)}>
              <DialogHeader>
                <DialogTitle>{editing ? "Edit warehouse" : "New warehouse"}</DialogTitle>
                <DialogDescription>Stored via /api/v1/master/warehouses</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2 sm:grid-cols-2">
                <Field
                  label="Code"
                  value={form.watch("code")}
                  disabled={!!editing}
                  onChange={(value) => void form.setValue("code", value, { shouldValidate: true })}
                />
                {form.formState.errors.code && <p role="alert">{form.formState.errors.code.message}</p>}
                <Field
                  label="Name"
                  value={form.watch("name")}
                  onChange={(value) => void form.setValue("name", value, { shouldValidate: true })}
                />
                {form.formState.errors.name && <p role="alert">{form.formState.errors.name.message}</p>}
                <Field
                  label="Address"
                  value={form.watch("address_line1")}
                  onChange={(value) => void form.setValue("address_line1", value, { shouldValidate: true })}
                />
                <Field
                  label="City"
                  value={form.watch("city")}
                  onChange={(value) => void form.setValue("city", value, { shouldValidate: true })}
                />
                <Field
                  label="Manager"
                  value={form.watch("manager_name")}
                  onChange={(value) => void form.setValue("manager_name", value, { shouldValidate: true })}
                />
                <Field
                  label="Phone"
                  value={form.watch("phone")}
                  onChange={(value) => void form.setValue("phone", value, { shouldValidate: true })}
                />
                {form.formState.errors.phone && <p role="alert">{form.formState.errors.phone.message}</p>}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>City</TableHead>
              <TableHead>Manager</TableHead>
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
                  <TableCell className="font-mono text-xs">{row.code}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.city || "—"}</TableCell>
                  <TableCell>{row.manager || "—"}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <ConfirmActionDialog
                      title="Delete warehouse?"
                      description="Soft-deletes the warehouse record."
                      confirmLabel="Delete"
                      onConfirm={async () => {
                        if (!token) return;
                        await masterDelete(token, "warehouses", String(row.id));
                        toast.success("Warehouse deleted");
                        await onSaved();
                      }}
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
                  No warehouses yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
