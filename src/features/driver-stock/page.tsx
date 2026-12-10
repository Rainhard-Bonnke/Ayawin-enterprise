
import { useMemo, useState } from "react";
import { ClipboardCheck, PackageCheck, Plus, RefreshCw, Truck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { v1Api, type FleetStocktake, type FleetStocktakeDetail } from "@/lib/api-v1";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useList } from "@/lib/queryHooks";
import { useDriverStockActions } from "./hooks/useDriverStockActions";
import { VehicleLocationRegisters } from "./components/VehicleLocationRegisters";
import { StocktakeSessionsRegister } from "./components/StocktakeSessionsRegister";



export function DriverStockPage() {
  const { token, user } = useAuth();
  const actions = useDriverStockActions(token ?? "", user?.id);
  const [saving, setSaving] = useState(false);
  const [session, setSession] = useState<FleetStocktakeDetail | null>(null);
  const [draftCounts, setDraftCounts] = useState<Record<string, string>>({});
  const [countNote, setCountNote] = useState("");
  const [vehicleForm, setVehicleForm] = useState({
    code: "",
    name: "",
    vehicle_registration: "",
    assigned_driver_user_id: "",
  });
  const [loadForm, setLoadForm] = useState({
    from_warehouse_id: "",
    to_vehicle_id: "",
    item_id: "",
    quantity: "",
  });
  const [countLocationId, setCountLocationId] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  const canLoad = user?.permissions?.includes("fleet.load") || user?.role === "Admin";
  const canCount = user?.permissions?.includes("fleet.count") || user?.role === "Admin";
  const canApprove = user?.permissions?.includes("fleet.approve") || user?.role === "Admin";
  const isDriver = String(user?.role || "")
    .toLowerCase()
    .includes("driver");
  const workspaceQuery = useList(
    queryKeys.inventory.driverWorkspace(user?.id),
    async ({ signal }) => {
      const [locations, counts, vehicleStock, catalog, drivers] = await Promise.all([
        v1Api.inventory.fleetLocations(token!, signal),
        v1Api.inventory.stocktakes(token!, signal),
        v1Api.inventory.fleetVehicleStock(token!, signal),
        v1Api.inventory.fleetItems(token!, signal),
        canLoad ? v1Api.inventory.fleetDrivers(token!, signal) : Promise.resolve([]),
      ]);
      return {
        locations,
        counts,
        vehicleStock,
        items: catalog.map((row) => ({
          id: String(row.id),
          item_code: String(row.item_code),
          name: String(row.name),
        })),
        drivers,
      };
    },
    { enabled: Boolean(token) },
  );
  const locations = workspaceQuery.data?.locations ?? EMPTY_ARRAY;
  const counts = workspaceQuery.data?.counts ?? [];
  const vehicleStock = workspaceQuery.data?.vehicleStock ?? [];
  const items = workspaceQuery.data?.items ?? [];
  const drivers = workspaceQuery.data?.drivers ?? [];
  const loading = workspaceQuery.isPending;
  const warehouses = useMemo(
    () => locations.filter((location) => location.location_type === "warehouse"),
    [locations],
  );
  const vehicles = useMemo(
    () => locations.filter((location) => location.location_type === "vehicle"),
    [locations],
  );

  const createVehicle = async () => {
    if (!token) return;
    if (
      !vehicleForm.code.trim() ||
      !vehicleForm.name.trim() ||
      !vehicleForm.vehicle_registration.trim() ||
      !vehicleForm.assigned_driver_user_id
    ) {
      toast.error("Enter a vehicle code, name, registration and assigned driver");
      return;
    }
    setSaving(true);
    try {
      await actions.createVehicle.mutateAsync(vehicleForm);
      setVehicleForm({ code: "", name: "", vehicle_registration: "", assigned_driver_user_id: "" });
      toast.success("Vehicle added as a stock location");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create vehicle");
    } finally {
      setSaving(false);
    }
  };

  const loadVehicle = async () => {
    if (!token) return;
    const quantity = Number(loadForm.quantity);
    if (
      !loadForm.from_warehouse_id ||
      !loadForm.to_vehicle_id ||
      !loadForm.item_id ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      toast.error("Choose a source warehouse, vehicle, product and positive quantity");
      return;
    }
    setSaving(true);
    try {
      const transfer = await actions.dispatchTransfer.mutateAsync({
        from_warehouse_id: loadForm.from_warehouse_id,
        to_warehouse_id: loadForm.to_vehicle_id,
        lines: [{ item_id: loadForm.item_id, quantity }],
        notes: `Driver vehicle load: ${vehicles.find((vehicle) => vehicle.id === loadForm.to_vehicle_id)?.vehicle_registration || "vehicle"}`,
      });
      toast.success(`Vehicle stock loaded · ${transfer.transfer_no}`);
      setLoadForm((form) => ({ ...form, quantity: "" }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Vehicle load failed");
    } finally {
      setSaving(false);
    }
  };

  const startCount = async (warehouseId: string) => {
    if (!token || !warehouseId) {
      toast.error("Choose a stock location");
      return;
    }
    setSaving(true);
    try {
      const started = await actions.startStocktake.mutateAsync({
        warehouseId,
        title: "Physical stock count",
      });
      const detail = await v1Api.inventory.stocktake(token, started.id);
      setDraftCounts(Object.fromEntries(detail.lines.map((line) => [line.id, ""])));
      setCountNote("");
      setSession(detail);
      setCountLocationId(warehouseId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start stock count");
    } finally {
      setSaving(false);
    }
  };

  const openCount = async (count: FleetStocktake) => {
    if (!token) return;
    setSaving(true);
    try {
      const detail = await v1Api.inventory.stocktake(token, count.id);
      setSession(detail);
      setReviewNote("");
      setDraftCounts(
        Object.fromEntries(
          detail.lines.map((line) => [
            line.id,
            line.counted_quantity == null ? "" : String(line.counted_quantity),
          ]),
        ),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to open stock count");
    } finally {
      setSaving(false);
    }
  };

  const submitCount = async () => {
    if (!token || !session) return;
    const missing = session.lines.find((line) => !draftCounts[line.id]?.trim());
    if (missing) {
      toast.error(`Enter a count for ${missing.item_code}; use 0 when none is on hand`);
      return;
    }
    setSaving(true);
    try {
      await actions.submitStocktake.mutateAsync({
        id: session.id,
        counts: session.lines.map((line) => ({
          line_id: line.id,
          counted_quantity: Number(draftCounts[line.id]),
          notes: countNote.trim() || undefined,
        })),
      });
      toast.success("Count submitted for supervisor review");
      setSession(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit count");
    } finally {
      setSaving(false);
    }
  };

  const reviewCount = async (decision: "approve" | "reject") => {
    if (!token || !session) return;
    setSaving(true);
    try {
      const result = await actions.reviewStocktake.mutateAsync({
        id: session.id,
        decision,
        note: reviewNote.trim() || undefined,
      });
      if (result.status === "recount_required") {
        toast.error(result.review_note || "Stock moved since count began. Start a fresh count.");
      } else {
        toast.success(
          decision === "approve"
            ? "Count approved; variances posted to the stock ledger"
            : "Count rejected without stock movement",
        );
      }
      setSession(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to review stock count");
    } finally {
      setSaving(false);
    }
  };

  const reopenCountForRecount = async (count: FleetStocktake) => {
    if (!token) return;
    setSaving(true);
    try {
      await actions.reopenStocktake.mutateAsync(count.id);
      toast.message("Count reopened with a fresh stock snapshot. Enter the recount values.");
      const reopened = await v1Api.inventory.stocktake(token, count.id);
      setSession(reopened);
      setDraftCounts(Object.fromEntries(reopened.lines.map((line) => [line.id, ""])));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to reopen stock count");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Driver & Warehouse Stock"
        description="Load stock from a warehouse to a driver’s vehicle, count it blind, then route any variance to a supervisor before posting."
        actions={
          <Button variant="outline" onClick={() => void workspaceQuery.refetch()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-2">
        {!isDriver && canLoad && (
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 p-2 text-primary">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold">Register a vehicle stock location</h2>
                  <p className="text-sm text-muted-foreground">
                    Each vehicle keeps its own stock balance in the warehouse ledger.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Location code</Label>
                  <Input
                    value={vehicleForm.code}
                    onChange={(e) => setVehicleForm((form) => ({ ...form, code: e.target.value }))}
                    placeholder="VAN-01"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Vehicle name</Label>
                  <Input
                    value={vehicleForm.name}
                    onChange={(e) => setVehicleForm((form) => ({ ...form, name: e.target.value }))}
                    placeholder="Nairobi delivery van 1"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Registration</Label>
                  <Input
                    value={vehicleForm.vehicle_registration}
                    onChange={(e) =>
                      setVehicleForm((form) => ({ ...form, vehicle_registration: e.target.value }))
                    }
                    placeholder="KDA 123A"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Assigned driver</Label>
                  <Select
                    value={vehicleForm.assigned_driver_user_id}
                    onValueChange={(value) =>
                      setVehicleForm((form) => ({ ...form, assigned_driver_user_id: value }))
                    }
                  >
                    <SelectTrigger aria-label="Assign driver to vehicle">
                      <SelectValue placeholder="Select driver" />
                    </SelectTrigger>
                    <SelectContent>
                      {drivers.map((driver) => (
                        <SelectItem key={driver.id} value={driver.id}>
                          {driver.full_name} · {driver.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={() => void createVehicle()}
                disabled={saving || drivers.length === 0}
              >
                <Plus className="mr-2 h-4 w-4" />
                Create vehicle location
              </Button>
              {drivers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Create an active user with the Driver role before assigning a vehicle.
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {!isDriver && canLoad && (
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-700">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold">Load a delivery vehicle</h2>
                  <p className="text-sm text-muted-foreground">
                    Posting the load transfers stock out of the warehouse and into the vehicle
                    location.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>From warehouse</Label>
                  <Select
                    value={loadForm.from_warehouse_id}
                    onValueChange={(value) =>
                      setLoadForm((form) => ({ ...form, from_warehouse_id: value }))
                    }
                  >
                    <SelectTrigger aria-label="Source warehouse">
                      <SelectValue placeholder="Source warehouse" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((location) => (
                        <SelectItem key={location.id} value={location.id}>
                          {location.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Driver vehicle</Label>
                  <Select
                    value={loadForm.to_vehicle_id}
                    onValueChange={(value) =>
                      setLoadForm((form) => ({ ...form, to_vehicle_id: value }))
                    }
                  >
                    <SelectTrigger aria-label="Destination vehicle">
                      <SelectValue placeholder="Vehicle" />
                    </SelectTrigger>
                    <SelectContent>
                      {vehicles.map((vehicle) => (
                        <SelectItem key={vehicle.id} value={vehicle.id}>
                          {vehicle.vehicle_registration} · {vehicle.driver_name || vehicle.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Product</Label>
                  <Select
                    value={loadForm.item_id}
                    onValueChange={(value) => setLoadForm((form) => ({ ...form, item_id: value }))}
                  >
                    <SelectTrigger aria-label="Product to load">
                      <SelectValue placeholder="Product" />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.item_code} · {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={loadForm.quantity}
                    onChange={(e) => setLoadForm((form) => ({ ...form, quantity: e.target.value }))}
                    placeholder="Cases / base units"
                  />
                </div>
              </div>
              <Button
                onClick={() => void loadVehicle()}
                disabled={saving || vehicles.length === 0 || warehouses.length === 0}
              >
                <Truck className="mr-2 h-4 w-4" />
                Post vehicle load
              </Button>
            </CardContent>
          </Card>
        )}

        {isDriver && (
          <Card className="xl:col-span-2">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <h2 className="font-semibold">My vehicle stock</h2>
                <p className="text-sm text-muted-foreground">
                  Your stock location is assigned by the warehouse manager. Count the physical
                  products before submitting your route close.
                </p>
              </div>
              <Badge variant="outline">
                {vehicles.length} assigned vehicle{vehicles.length === 1 ? "" : "s"}
              </Badge>
            </CardContent>
          </Card>
        )}

        <Card className="xl:col-span-2">
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold">Vehicle and warehouse locations</h2>
                <p className="text-sm text-muted-foreground">
                  Deliveries should be dispatched from the vehicle that carries the stock.
                </p>
              </div>
              {canCount && (
                <div className="flex w-full gap-2 sm:w-auto">
                  <Select value={countLocationId} onValueChange={setCountLocationId}>
                    <SelectTrigger className="min-w-52" aria-label="Choose stock location for physical count">
                      <SelectValue placeholder="Choose location to count" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.map((location) => (
                        <SelectItem key={location.id} value={location.id}>
                          {location.location_type === "vehicle" ? "Vehicle · " : "Warehouse · "}
                          {location.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => void startCount(countLocationId)}
                    disabled={saving || !countLocationId}
                  >
                    <ClipboardCheck className="mr-2 h-4 w-4" />
                    Start physical count
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <VehicleLocationRegisters locations={locations} vehicleStock={vehicleStock} loading={loading} />

        <StocktakeSessionsRegister
          counts={counts}
          loading={loading}
          saving={saving}
          canCount={Boolean(canCount)}
          canApprove={Boolean(canApprove)}
          onOpen={(count) => void openCount(count)}
          onRecount={(count) => void reopenCountForRecount(count)}
        />
      </div>

      <Dialog
        open={Boolean(session)}
        onOpenChange={(open) => {
          if (!open && !saving) setSession(null);
        }}
      >
        <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col">
          <DialogHeader>
            <DialogTitle>
              {session?.count_no} · {session?.location_name}
            </DialogTitle>
            <DialogDescription>
              {session?.status === "counting"
                ? "Count what is physically present. Expected stock is hidden until you submit."
                : "Compare the submitted physical quantities with the frozen expected snapshot."}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product</TableHead>
                  {session?.status !== "counting" && canApprove && (
                    <TableHead className="text-right">Expected</TableHead>
                  )}
                  <TableHead className="text-right">Physical count</TableHead>
                  {session?.status !== "counting" && canApprove && (
                    <TableHead className="text-right">Variance</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {session?.lines.map((line) => {
                  const variance =
                    Number(line.counted_quantity || 0) - Number(line.expected_quantity || 0);
                  return (
                    <TableRow key={line.id}>
                      <TableCell className="font-mono text-xs">{line.item_code}</TableCell>
                      <TableCell>{line.item_name}</TableCell>
                      {session.status !== "counting" && canApprove && (
                        <TableCell className="text-right">{line.expected_quantity}</TableCell>
                      )}
                      <TableCell className="text-right">
                        {session.status === "counting" && canCount ? (
                          <Input
                            aria-label={`Physical count ${line.item_code}`}
                            className="ml-auto w-32 text-right"
                            type="number"
                            min="0"
                            step="any"
                            value={draftCounts[line.id] ?? ""}
                            onChange={(e) =>
                              setDraftCounts((draft) => ({ ...draft, [line.id]: e.target.value }))
                            }
                          />
                        ) : (
                          line.counted_quantity
                        )}
                        {line.uom_code && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {line.uom_code}
                          </span>
                        )}
                      </TableCell>
                      {session.status !== "counting" && canApprove && (
                        <TableCell
                          className={`text-right font-semibold ${variance < 0 ? "text-destructive" : variance > 0 ? "text-emerald-700" : ""}`}
                        >
                          {variance > 0 ? "+" : ""}
                          {variance}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {session?.status === "counting" && (
            <div className="space-y-1.5">
              <Label>Count notes (optional)</Label>
              <Input
                value={countNote}
                onChange={(e) => setCountNote(e.target.value)}
                placeholder="Seal number, recount note, or count context"
              />
            </div>
          )}
          {session?.status === "submitted" && canApprove && (
            <div className="space-y-1.5">
              <Label>Review note</Label>
              <Input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Required for rejection; optional for approval"
              />
            </div>
          )}
          {session?.status === "recount_required" && (
            <div className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-900">
              {session.review_note ||
                "Stock moved after the count started. Start a fresh count; no variances were posted."}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSession(null)} disabled={saving}>
              Close
            </Button>
            {session?.status === "counting" && canCount && (
              <Button onClick={() => void submitCount()} disabled={saving}>
                Submit for review
              </Button>
            )}
            {session?.status === "submitted" && canApprove && (
              <>
                <Button
                  variant="outline"
                  onClick={() => void reviewCount("reject")}
                  disabled={saving}
                >
                  Reject / recount
                </Button>
                <Button onClick={() => void reviewCount("approve")} disabled={saving}>
                  Approve and post variances
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
