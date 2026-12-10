
import { useState } from "react";
import { Plus, X, LoaderCircle, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type BackendMasterItem, type BackendWarehouse } from "@/lib/api-types";
import { normalizeMasterItem, normalizeMasterWarehouse, v1Api } from "@/lib/api-v1";
import { useAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useList } from "@/lib/queryHooks";
import {
  MaterialRequisitionsRegister,
  type MaterialRequisitionRow,
} from "./components/MaterialRequisitionsRegister";



type RequestLine = { item_id: string; quantity: string; notes: string };

export function MaterialRequisitionsPage() {
  const { token, user } = useAuth();
  const canCreate = hasPermission(user, "inventory.material_requisition.create");
  const canApprove = user?.role === "Admin" || hasPermission(user, "inventory.material_requisition.approve");
  const registerQuery = useList(
    queryKeys.inventory.materialRequisitions(),
    async ({ signal }) => {
      const [rows, catalog, locations] = await Promise.all([
        v1Api.inventory.materialRequisitions(token!, "", signal),
        v1Api.master.items(token!, 2000, signal),
        v1Api.master.warehouses(token!, signal),
      ]);
      return {
        rows,
        items: catalog.map(normalizeMasterItem) as BackendMasterItem[],
        warehouses: locations.map(normalizeMasterWarehouse) as BackendWarehouse[],
      };
    },
    { enabled: Boolean(token) },
  );
  const rows = registerQuery.data?.rows ?? [];
  const items = registerQuery.data?.items ?? [];
  const warehouses = registerQuery.data?.warehouses ?? [];
  const [open, setOpen] = useState(false);
  const loading = registerQuery.isPending || registerQuery.isFetching;
  const [saving, setSaving] = useState(false);
  const [warehouseId, setWarehouseId] = useState("");
  const [department, setDepartment] = useState("");
  const [requiredDate, setRequiredDate] = useState("");
  const [purpose, setPurpose] = useState("");
  const [lines, setLines] = useState<RequestLine[]>([{ item_id: "", quantity: "1", notes: "" }]);
  const createAction = useAction({
    mutationFn: (body: Record<string, unknown>) =>
      v1Api.inventory.createMaterialRequisition(token!, body),
    invalidate: [queryKeys.inventory.materialRequisitions()],
  });
  const submitAction = useAction({
    mutationFn: (id: string) => v1Api.inventory.submitMaterialRequisition(token!, id),
    invalidate: [queryKeys.inventory.materialRequisitions()],
  });
  const reviewAction = useAction({
    mutationFn: (input: { id: string; decision: "approve" | "reject" }) =>
      v1Api.inventory.reviewMaterialRequisition(token!, input.id, input.decision),
    invalidate: [queryKeys.inventory.materialRequisitions()],
  });
  const reset = () => {
    setWarehouseId("");
    setDepartment("");
    setRequiredDate("");
    setPurpose("");
    setLines([{ item_id: "", quantity: "1", notes: "" }]);
  };
  const create = async () => {
    if (
      !token ||
      !canCreate ||
      !warehouseId ||
      !purpose.trim() ||
      lines.some((line) => !line.item_id || Number(line.quantity) <= 0)
    ) {
      toast.error("Choose a warehouse, state the purpose, and enter valid item quantities.");
      return;
    }
    setSaving(true);
    try {
      await createAction.mutateAsync({
        warehouse_id: warehouseId,
        department,
        required_date: requiredDate || null,
        purpose,
        lines: lines.map((line) => ({
          item_id: line.item_id,
          quantity: Number(line.quantity),
          notes: line.notes,
        })),
      });
      toast.success("Draft material requisition created");
      setOpen(false);
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create requisition");
    } finally {
      setSaving(false);
    }
  };
  const submit = async (id: string) => {
    if (!token || !canCreate) return;
    try {
      await submitAction.mutateAsync(id);
      toast.success("Requisition submitted for approval");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit requisition");
    }
  };
  const review = async (id: string, decision: "approve" | "reject") => {
    if (!token || !canApprove) return;
    try {
      await reviewAction.mutateAsync({ id, decision });
      toast.success(decision === "approve" ? "Requisition approved" : "Requisition rejected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not review requisition");
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        title="Material requisitions"
        description="Request stock for internal use by a department, route or operating team. Approved requests can be issued in part or in full."
        actions={
          <>
            <Button
              variant="outline"
              disabled={loading}
              onClick={() => void registerQuery.refetch()}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            {canCreate && (
              <Button onClick={() => setOpen(true)}>
                <Plus className="mr-2 h-4 w-4" /> New requisition
              </Button>
            )}
          </>
        }
      />
      {registerQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {registerQuery.error.message}{" "}
          <Button variant="ghost" size="sm" onClick={() => void registerQuery.refetch()}>
            Retry
          </Button>
        </p>
      )}
      <MaterialRequisitionsRegister
        rows={rows as MaterialRequisitionRow[]}
        userId={user?.id == null ? undefined : String(user.id)}
        canCreate={canCreate}
        canApprove={Boolean(canApprove)}
        loading={loading}
        onSubmit={(id) => void submit(id)}
        onReview={(id, decision) => void review(id, decision)}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>New material requisition</DialogTitle>
            <DialogDescription>
              This requests existing stock for internal consumption. Supplier purchases belong in
              Procurement.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Issue from warehouse</Label>
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger>
                  <SelectValue className="text-foreground" placeholder="Choose warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses
                    .filter(
                      (warehouse) =>
                        (warehouse as BackendWarehouse & { location_type?: string })
                          .location_type !== "vehicle",
                    )
                    .map((warehouse) => (
                      <SelectItem key={String(warehouse.id)} value={String(warehouse.id)}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Requesting department</Label>
              <Input
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
                placeholder="e.g. Sales, Events, Maintenance"
              />
            </div>
            <div className="space-y-2">
              <Label>Required date</Label>
              <Input
                type="date"
                value={requiredDate}
                onChange={(event) => setRequiredDate(event.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Purpose / job reference</Label>
              <Textarea
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                placeholder="Explain what these materials will be used for"
                maxLength={1000}
              />
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Requested items</Label>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setLines((current) => [...current, { item_id: "", quantity: "1", notes: "" }])
                }
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add line
              </Button>
            </div>
            {lines.map((line, index) => (
              <div
                key={index}
                className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_120px_1fr_auto]"
              >
                <Select
                  value={line.item_id}
                  onValueChange={(item_id) =>
                    setLines((current) =>
                      current.map((candidate, i) =>
                        i === index ? { ...candidate, item_id } : candidate,
                      ),
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue className="text-foreground" placeholder="Choose stocked item" />
                  </SelectTrigger>
                  <SelectContent>
                    {items
                      .filter((item) => item.is_active)
                      .map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.item_code} · {item.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={line.quantity}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((candidate, i) =>
                        i === index ? { ...candidate, quantity: event.target.value } : candidate,
                      ),
                    )
                  }
                  aria-label="Requested quantity"
                />
                <Input
                  value={line.notes}
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((candidate, i) =>
                        i === index ? { ...candidate, notes: event.target.value } : candidate,
                      ),
                    )
                  }
                  placeholder="Line notes"
                />
                {lines.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setLines((current) => current.filter((_, i) => i !== index))}
                    aria-label="Remove line"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={saving || !items.length || !warehouses.length}
              onClick={() => void create()}
            >
              {saving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Save draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
