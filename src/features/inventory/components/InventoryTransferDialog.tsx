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

export type InventoryTransferForm = {
  from_warehouse_id: string;
  to_warehouse_id: string;
  item_id: string;
  quantity: string;
  notes: string;
};

type WarehouseOption = { id: string | number; name: string };
type ItemOption = { id: string; item_code: string; name: string };

type InventoryTransferDialogProps = {
  open: boolean;
  form: InventoryTransferForm;
  warehouses: WarehouseOption[];
  items: ItemOption[];
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onFieldChange: (field: keyof InventoryTransferForm, value: string) => void;
  onSubmit: () => void;
};

export function InventoryTransferDialog({
  open,
  form,
  warehouses,
  items,
  saving,
  onOpenChange,
  onFieldChange,
  onSubmit,
}: InventoryTransferDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Warehouse transfer</DialogTitle>
          <DialogDescription>Move stock between warehouses (posted immediately).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="space-y-1.5">
            <Label>From warehouse</Label>
            <Select
              value={form.from_warehouse_id}
              onValueChange={(value) => onFieldChange("from_warehouse_id", value)}
            >
              <SelectTrigger aria-label="From warehouse">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((warehouse) => (
                  <SelectItem key={warehouse.id} value={String(warehouse.id)}>
                    {warehouse.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>To warehouse</Label>
            <Select
              value={form.to_warehouse_id}
              onValueChange={(value) => onFieldChange("to_warehouse_id", value)}
            >
              <SelectTrigger aria-label="To warehouse">
                <SelectValue placeholder="Destination" />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((warehouse) => (
                  <SelectItem key={warehouse.id} value={String(warehouse.id)}>
                    {warehouse.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Item</Label>
            <Select value={form.item_id} onValueChange={(value) => onFieldChange("item_id", value)}>
              <SelectTrigger aria-label="Transfer item">
                <SelectValue placeholder="Product" />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.item_code} — {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inventory-transfer-quantity">Quantity</Label>
            <Input
              id="inventory-transfer-quantity"
              type="number"
              min={0.01}
              step="any"
              value={form.quantity}
              onChange={(event) => onFieldChange("quantity", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inventory-transfer-notes">Notes (optional)</Label>
            <Input
              id="inventory-transfer-notes"
              value={form.notes}
              onChange={(event) => onFieldChange("notes", event.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving ? "Posting…" : "Post transfer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
