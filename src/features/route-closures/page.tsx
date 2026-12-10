
import { useState } from "react";
import { ClipboardCheck, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { useAuth } from "@/lib/auth";
import { v1Api, type RouteClosureRecord } from "@/lib/api-v1";
import { toast } from "sonner";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useList } from "@/lib/queryHooks";
import { RouteClosureRegister } from "@/features/route-closures/components/RouteClosureRegister";



type DriverOption = { id: string; full_name: string; email: string };
const today = () => new Date().toISOString().slice(0, 10);
export function RouteClosuresPage() {
  const { token, user } = useAuth();
  const permissions = user?.permissions || [];
  const isAdmin = user?.role === "Admin";
  const isDriver = String(user?.role || "")
    .toLowerCase()
    .includes("driver");
  const canSubmit =
    isAdmin || permissions.includes("fleet.count") || permissions.includes("sales.create");
  const canReview =
    isAdmin || permissions.includes("fleet.approve") || permissions.includes("sales.approve");
  const canChooseDriver = !isDriver && (isAdmin || permissions.includes("fleet.load"));
  const [routeDate, setRouteDate] = useState(today());
  const [routeCode, setRouteCode] = useState("");
  const [driverId, setDriverId] = useState(String(user?.id || ""));
  const [declaredCollection, setDeclaredCollection] = useState("");
  const [closeNote, setCloseNote] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const userId = String(user?.id ?? "");
  const workspaceQuery = useList(
    queryKeys.sales.routeClosures(routeDate, userId),
    async ({ signal }) => {
      const [closures, drivers] = await Promise.all([
        v1Api.sales.routeClosures(token!, { route_date: routeDate }, signal),
        canChooseDriver
          ? v1Api.sales.routeDrivers(token!, signal).catch(() => [])
          : Promise.resolve([]),
      ]);
      return { closures, drivers };
    },
    { enabled: Boolean(token) },
  );
  const closures = workspaceQuery.data?.closures ?? [];
  const drivers = (workspaceQuery.data?.drivers ?? []) as DriverOption[];
  const loading = workspaceQuery.isPending || workspaceQuery.isFetching;
  const [saving, setSaving] = useState(false);

  const loadWorkspace = async () => {
    await workspaceQuery.refetch();
  };
  const submitAction = useAction({
    mutationFn: (body: {
      route_code: string;
      route_date: string;
      driver_user_id: string;
      declared_collection: number;
      note?: string;
    }) => v1Api.sales.submitRouteClosure(token!, body),
    invalidate: [queryKeys.sales.routeClosures(routeDate, userId)],
  });
  const reviewAction = useAction({
    mutationFn: (input: { id: string; decision: "approve" | "reject"; note: string }) =>
      v1Api.sales.reviewRouteClosure(token!, input.id, input.decision, input.note),
    invalidate: [queryKeys.sales.routeClosures(routeDate, userId)],
  });

  const submitClose = async () => {
    if (!token) return;
    const amount = Number(declaredCollection);
    if (!routeCode.trim() || !driverId || !Number.isFinite(amount) || amount < 0) {
      toast.error("Enter a route, driver and valid declared collection");
      return;
    }
    setSaving(true);
    try {
      await submitAction.mutateAsync({
        route_code: routeCode.trim(),
        route_date: routeDate,
        driver_user_id: isDriver ? String(user?.id || "") : driverId,
        declared_collection: amount,
        note: closeNote.trim() || undefined,
      });
      toast.success("Route close submitted for review");
      setDeclaredCollection("");
      setCloseNote("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit route close");
    } finally {
      setSaving(false);
    }
  };

  const review = async (closure: RouteClosureRecord, decision: "approve" | "reject") => {
    if (!token) return;
    setSaving(true);
    try {
      await reviewAction.mutateAsync({
        id: closure.id,
        decision,
        note: reviewNotes[closure.id] || "",
      });
      toast.success(decision === "approve" ? "Route close approved" : "Route close rejected");
      setReviewNotes((current) => ({ ...current, [closure.id]: "" }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to review route close");
    } finally {
      setSaving(false);
    }
  };

  const submitted = closures.filter((closure) => closure.status === "submitted");
  const exceptions = submitted.filter(
    (closure) =>
      Number(closure.proof_pending_count) > 0 ||
      Number(closure.discrepancy_count) > 0 ||
      Math.abs(Number(closure.collection_variance)) > 0.005,
  );

  return (
    <div>
      <PageHeader
        title="Route closures"
        description="Reconcile customer proof, declared cash and posted receipts before closing a delivery route."
        actions={
          <Button variant="outline" onClick={() => void loadWorkspace()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />
      {workspaceQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {workspaceQuery.error.message}{" "}
          <Button variant="ghost" size="sm" onClick={() => void loadWorkspace()}>
            Retry
          </Button>
        </p>
      )}

      <section className="mb-6 grid gap-3 sm:grid-cols-3" aria-label="Route close summary">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium uppercase text-muted-foreground">Submitted</div>
            <div className="mt-1 text-2xl font-semibold">{submitted.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium uppercase text-muted-foreground">
              Needs attention
            </div>
            <div className="mt-1 text-2xl font-semibold text-amber-700">{exceptions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium uppercase text-muted-foreground">
              Approved today
            </div>
            <div className="mt-1 text-2xl font-semibold">
              {closures.filter((closure) => closure.status === "approved").length}
            </div>
          </CardContent>
        </Card>
      </section>

      {canSubmit && (
        <section className="mb-6 border-y border-border py-5">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Submit route close</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="route-code">Route</Label>
              <Input
                id="route-code"
                value={routeCode}
                onChange={(event) => setRouteCode(event.target.value)}
                placeholder="e.g. NAIROBI-WEST"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="route-date">Service date</Label>
              <Input
                id="route-date"
                type="date"
                value={routeDate}
                onChange={(event) => setRouteDate(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Driver</Label>
              {canChooseDriver ? (
                <Select value={driverId} onValueChange={setDriverId}>
                  <SelectTrigger aria-label="Select route driver">
                    <SelectValue placeholder="Choose driver" />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.map((driver) => (
                      <SelectItem key={driver.id} value={driver.id}>
                        {driver.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  value={user?.full_name || user?.username || "Signed-in driver"}
                  readOnly
                  aria-label="Assigned driver"
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="declared-collection">Declared collection (KES)</Label>
              <Input
                id="declared-collection"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={declaredCollection}
                onChange={(event) => setDeclaredCollection(event.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="close-note">Handover note</Label>
              <Textarea
                id="close-note"
                value={closeNote}
                onChange={(event) => setCloseNote(event.target.value)}
                placeholder="Optional handover reference or exception context"
              />
            </div>
            <Button onClick={() => void submitClose()} disabled={saving || !canSubmit}>
              <ClipboardCheck className="mr-2 h-4 w-4" /> Submit for review
            </Button>
          </div>
        </section>
      )}

      <RouteClosureRegister
        routeDate={routeDate}
        closures={closures}
        loading={loading}
        canReview={canReview}
        saving={saving}
        reviewNotes={reviewNotes}
        onDateChange={setRouteDate}
        onReviewNoteChange={(id, value) =>
          setReviewNotes((current) => ({ ...current, [id]: value }))
        }
        onReview={(closure, decision) => void review(closure, decision)}
      />
    </div>
  );
}
