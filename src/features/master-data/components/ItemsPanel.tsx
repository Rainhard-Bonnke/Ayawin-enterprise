import { useState } from "react";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { KES } from "@/lib/format";
import type { BackendMasterItem, BackendTaxGroup } from "@/lib/api-types";
import { apiV1FetchBlob, masterCreate, masterDelete, masterUpdate, normalizeMasterItem } from "@/lib/api-v1";
import { toast } from "sonner";
import { MasterDataField as Field } from "@/features/master-data/components/MasterDataField";
import { buildMasterItemPayload } from "@/features/master-data/hooks/masterItemForm";
export function ItemsPanel({
  loading,
  rows,
  taxGroups,
  token,
  onSaved,
  onItemsChange,
}: {
  loading: boolean;
  rows: BackendMasterItem[];
  taxGroups: BackendTaxGroup[];
  token: string | null;
  onSaved: () => Promise<void>;
  onItemsChange: (
    updater: BackendMasterItem[] | ((prev: BackendMasterItem[]) => BackendMasterItem[]),
  ) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BackendMasterItem | null>(null);
  const [form, setForm] = useState({
    item_code: "",
    name: "",
    barcode: "",
    standard_cost: "0",
    reorder_point: "0",
    tax_group_id: "",
    lot_tracking_enabled: false,
    etims_item_classification_code: "",
    etims_item_code: "",
    etims_item_type_code: "",
    etims_origin_country_code: "",
    etims_packaging_unit_code: "",
    etims_package_quantity: "",
    etims_quantity_unit_code: "",
    etims_tax_type_code: "",
  });
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditing(null);
    setForm({
      item_code: "",
      name: "",
      barcode: "",
      standard_cost: "0",
      reorder_point: "0",
      tax_group_id: taxGroups.find((group) => group.code === "STD-VAT")?.id || "",
      lot_tracking_enabled: false,
      etims_item_classification_code: "",
      etims_item_code: "",
      etims_item_type_code: "",
      etims_origin_country_code: "",
      etims_packaging_unit_code: "",
      etims_package_quantity: "",
      etims_quantity_unit_code: "",
      etims_tax_type_code: "",
    });
    setOpen(true);
  };

  const openEdit = (row: BackendMasterItem) => {
    setEditing(row);
    setForm({
      item_code: row.item_code,
      name: row.name,
      barcode: row.barcode || "",
      standard_cost: String(row.standard_cost),
      reorder_point: String(row.reorder_point),
      tax_group_id:
        row.tax_group_id || taxGroups.find((group) => group.code === "STD-VAT")?.id || "",
      lot_tracking_enabled: row.lot_tracking_enabled,
      etims_item_classification_code: row.etims_item_classification_code || "",
      etims_item_code: row.etims_item_code || "",
      etims_item_type_code: row.etims_item_type_code || "",
      etims_origin_country_code: row.etims_origin_country_code || "",
      etims_packaging_unit_code: row.etims_packaging_unit_code || "",
      etims_package_quantity:
        row.etims_package_quantity == null ? "" : String(row.etims_package_quantity),
      etims_quantity_unit_code: row.etims_quantity_unit_code || "",
      etims_tax_type_code: row.etims_tax_type_code || "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!token || !form.item_code || !form.name) return;
    if (!form.tax_group_id) {
      toast.error("Choose the sales tax treatment approved for this item.");
      return;
    }
    setSaving(true);
    try {
      const { item_code, body } = buildMasterItemPayload(form);
      if (editing) {
        const updated = normalizeMasterItem(
          await masterUpdate(token, "items", editing.id, body),
        ) as BackendMasterItem;
        toast.success("Item updated");
        await onSaved();
        onItemsChange((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
      } else {
        const created = normalizeMasterItem(
          await masterCreate(token, "items", { item_code, ...body }),
        ) as BackendMasterItem;
        toast.success("Item created");
        onItemsChange((prev) => {
          const exists = prev.some(
            (row) => row.id === created.id || row.item_code === created.item_code,
          );
          return exists
            ? prev.map((row) => (row.item_code === created.item_code ? created : row))
            : [created, ...prev];
        });
        await onSaved();
      }
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex justify-end">
          <Button
            variant="outline"
            className="mr-2"
            disabled={!token}
            onClick={async () => {
              if (!token) return;
              try {
                const blob = await apiV1FetchBlob("/master/items/etims-unmapped.csv", {}, token);
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = "etims-unmapped-items.csv";
                anchor.click();
                URL.revokeObjectURL(url);
              } catch (error) {
                toast.error(
                  error instanceof Error ? error.message : "Unable to export unmapped items",
                );
              }
            }}
          >
            <Download className="mr-2 h-4 w-4" />
            Unmapped eTIMS items
          </Button>
          <Button
            onClick={() => {
              openNew();
              setOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add item
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing ? "Edit item" : "New item"}</DialogTitle>
                <DialogDescription>Stored in PostgreSQL via /api/v1/master/items</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2">
                <Field
                  label="Item code (SKU)"
                  value={form.item_code}
                  disabled={!!editing}
                  onChange={(v) => setForm((p) => ({ ...p, item_code: v }))}
                />
                <Field
                  label="Name"
                  value={form.name}
                  onChange={(v) => setForm((p) => ({ ...p, name: v }))}
                />
                <Field
                  label="Barcode"
                  value={form.barcode}
                  onChange={(v) => setForm((p) => ({ ...p, barcode: v }))}
                />
                <Field
                  label="Standard cost"
                  value={form.standard_cost}
                  onChange={(v) => setForm((p) => ({ ...p, standard_cost: v }))}
                />
                <Field
                  label="Reorder point"
                  value={form.reorder_point}
                  onChange={(v) => setForm((p) => ({ ...p, reorder_point: v }))}
                />
                <div className="space-y-1.5">
                  <Label>Sales tax treatment</Label>
                  <Select
                    value={form.tax_group_id}
                    onValueChange={(value) => setForm((p) => ({ ...p, tax_group_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose tax treatment" />
                    </SelectTrigger>
                    <SelectContent>
                      {taxGroups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name} ({group.tax_treatment.replaceAll("_", " ")})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Use the product’s approved classification. Exempt and zero-rated supplies have
                    different tax treatment. Excise-rated items need an excise workflow before sale.
                  </p>
                </div>
                <div className="border-t pt-3">
                  <p className="mb-3 text-sm font-medium">KRA eTIMS mapping</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Item classification code"
                      value={form.etims_item_classification_code}
                      onChange={(v) =>
                        setForm((p) => ({ ...p, etims_item_classification_code: v }))
                      }
                    />
                    <Field
                      label="eTIMS item code"
                      value={form.etims_item_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_item_code: v }))}
                    />
                    <Field
                      label="Item type code"
                      value={form.etims_item_type_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_item_type_code: v }))}
                    />
                    <Field
                      label="Origin country code"
                      value={form.etims_origin_country_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_origin_country_code: v }))}
                    />
                    <Field
                      label="Packaging unit code"
                      value={form.etims_packaging_unit_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_packaging_unit_code: v }))}
                    />
                    <Field
                      label="Package quantity"
                      value={form.etims_package_quantity}
                      onChange={(v) => setForm((p) => ({ ...p, etims_package_quantity: v }))}
                    />
                    <Field
                      label="Quantity unit code"
                      value={form.etims_quantity_unit_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_quantity_unit_code: v }))}
                    />
                    <Field
                      label="eTIMS tax type code"
                      value={form.etims_tax_type_code}
                      onChange={(v) => setForm((p) => ({ ...p, etims_tax_type_code: v }))}
                    />
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Enter codes from the company’s current KRA eTIMS code list. The system does not
                    infer a KRA classification from the ERP tax group.
                  </p>
                </div>
                <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={form.lot_tracking_enabled}
                    onChange={(event) =>
                      setForm((p) => ({ ...p, lot_tracking_enabled: event.target.checked }))
                    }
                  />
                  <span>
                    <span className="font-medium">Track batches and expiry (FEFO)</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Enable only when current stock is zero or reconciled to lots. Tracked receipts
                      require batch and expiry; deliveries and issues consume earliest unexpired
                      lots first.
                    </span>
                  </span>
                </label>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Cost</TableHead>
              <TableHead>Reorder</TableHead>
              <TableHead>Sales tax</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.item_code}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{KES(row.standard_cost)}</TableCell>
                  <TableCell>{row.reorder_point}</TableCell>
                  <TableCell>
                    {taxGroups.find((group) => group.id === row.tax_group_id)?.name || "Unassigned"}
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <ConfirmActionDialog
                      title="Delete item?"
                      description="Soft-deletes the item. It will no longer appear in lists."
                      confirmLabel="Delete"
                      onConfirm={async () => {
                        if (!token) return;
                        await masterDelete(token, "items", row.id);
                        toast.success("Item deleted");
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
                <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                  No items yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
