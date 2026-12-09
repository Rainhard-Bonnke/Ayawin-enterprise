import type { Dispatch, SetStateAction } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type LifecycleEmployee = { id: string; name: string };
type LifecycleForm = {
  basic_salary: string;
  house_allowance: string;
  transport_allowance: string;
  job_title: string;
  department: string;
  branch_id: string;
  reason: string;
};
type LifecycleEvent = Record<string, unknown>;

type EmployeeLifecycleDialogProps = {
  lifecycleEmployee: LifecycleEmployee | null;
  setLifecycleEmployee: (employee: LifecycleEmployee | null) => void;
  canRequestLifecycle: boolean;
  canApproveLifecycle: boolean;
  lifecycleType: string;
  setLifecycleType: (value: string) => void;
  lifecycleEffectiveDate: string;
  setLifecycleEffectiveDate: (value: string) => void;
  lifecycleForm: LifecycleForm;
  setLifecycleForm: Dispatch<SetStateAction<LifecycleForm>>;
  branches: LifecycleEvent[];
  lifecycleSaving: boolean;
  submitLifecycleRequest: () => void;
  lifecycleLoading: boolean;
  lifecycleEvents: LifecycleEvent[];
  lifecycleDecisionNote: string;
  setLifecycleDecisionNote: (value: string) => void;
  decideLifecycle: (eventId: string, decision: "approved" | "rejected") => void;
  applyLifecycle: (eventId: string) => void;
  localDateInputValue: () => string;
};

export function EmployeeLifecycleDialog({
  lifecycleEmployee,
  setLifecycleEmployee,
  canRequestLifecycle,
  canApproveLifecycle,
  lifecycleType,
  setLifecycleType,
  lifecycleEffectiveDate,
  setLifecycleEffectiveDate,
  lifecycleForm,
  setLifecycleForm,
  branches,
  lifecycleSaving,
  submitLifecycleRequest,
  lifecycleLoading,
  lifecycleEvents,
  lifecycleDecisionNote,
  setLifecycleDecisionNote,
  decideLifecycle,
  applyLifecycle,
  localDateInputValue,
}: EmployeeLifecycleDialogProps) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Employee lifecycle</DialogTitle>
        <DialogDescription>
          {lifecycleEmployee?.name} - effective-dated changes require independent approval.
        </DialogDescription>
      </DialogHeader>

      {canRequestLifecycle && (
        <section className="space-y-4 border-b pb-5">
          <h3 className="text-sm font-semibold">Request a change</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Change type</Label>
              <Select value={lifecycleType} onValueChange={setLifecycleType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="probation_confirmation">Confirm probation</SelectItem>
                  <SelectItem value="promotion">Promotion</SelectItem>
                  <SelectItem value="salary_change">Salary change</SelectItem>
                  <SelectItem value="branch_transfer">Branch transfer</SelectItem>
                  <SelectItem value="termination">Termination</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Effective date</Label>
              <Input
                type="date"
                value={lifecycleEffectiveDate}
                onChange={(event) => setLifecycleEffectiveDate(event.target.value)}
              />
            </div>

            {(lifecycleType === "salary_change" || lifecycleType === "promotion") && (
              <>
                {lifecycleType === "promotion" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>New job title</Label>
                      <Input
                        value={lifecycleForm.job_title}
                        onChange={(event) =>
                          setLifecycleForm((form) => ({ ...form, job_title: event.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Department</Label>
                      <Input
                        value={lifecycleForm.department}
                        onChange={(event) =>
                          setLifecycleForm((form) => ({ ...form, department: event.target.value }))
                        }
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label>
                    {lifecycleType === "promotion"
                      ? "New basic salary (optional)"
                      : "New basic salary"}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lifecycleForm.basic_salary}
                    onChange={(event) =>
                      setLifecycleForm((form) => ({ ...form, basic_salary: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>House allowance (optional)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lifecycleForm.house_allowance}
                    onChange={(event) =>
                      setLifecycleForm((form) => ({ ...form, house_allowance: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Transport allowance (optional)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lifecycleForm.transport_allowance}
                    onChange={(event) =>
                      setLifecycleForm((form) => ({
                        ...form,
                        transport_allowance: event.target.value,
                      }))
                    }
                  />
                </div>
              </>
            )}

            {lifecycleType === "branch_transfer" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Destination branch</Label>
                <Select
                  value={lifecycleForm.branch_id}
                  onValueChange={(branchId) =>
                    setLifecycleForm((form) => ({ ...form, branch_id: branchId }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={String(branch.id)} value={String(branch.id)}>
                        {String(branch.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {lifecycleType === "termination" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Reason</Label>
                <Input
                  value={lifecycleForm.reason}
                  onChange={(event) =>
                    setLifecycleForm((form) => ({ ...form, reason: event.target.value }))
                  }
                  maxLength={1000}
                />
              </div>
            )}
          </div>
          <Button
            onClick={submitLifecycleRequest}
            disabled={lifecycleSaving || !lifecycleEffectiveDate}
          >
            {lifecycleSaving ? "Submitting..." : "Submit for approval"}
          </Button>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Request history</h3>
        {lifecycleLoading && (
          <p className="text-sm text-muted-foreground">Loading lifecycle history...</p>
        )}
        {!lifecycleLoading && lifecycleEvents.length === 0 && (
          <p className="text-sm text-muted-foreground">No lifecycle requests recorded.</p>
        )}
        {lifecycleEvents.map((event) => {
          const eventId = String(event.id);
          const status = String(event.status || "pending");
          const effectiveDate = String(event.effective_date || "").slice(0, 10);
          const eventType = String(event.event_type || "").replaceAll("_", " ");
          const values =
            event.requested_values && typeof event.requested_values === "object"
              ? Object.entries(event.requested_values as Record<string, unknown>)
                  .map(([key, value]) => `${key.replaceAll("_", " ")}: ${String(value)}`)
                  .join(" - ")
              : "";
          return (
            <div key={eventId} className="space-y-3 border-b py-3 last:border-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-medium capitalize">{eventType}</div>
                  <div className="text-xs text-muted-foreground">
                    Effective {effectiveDate}
                    {values ? ` - ${values}` : ""}
                  </div>
                  {event.decision_note ? (
                    <div className="mt-1 text-xs text-muted-foreground">
                      Review note: {String(event.decision_note)}
                    </div>
                  ) : null}
                </div>
                <StatusBadge status={status} />
              </div>
              {canApproveLifecycle && status === "pending" && (
                <div className="flex flex-wrap gap-2">
                  <Input
                    className="min-w-56 flex-1"
                    value={lifecycleDecisionNote}
                    onChange={(eventInput) => setLifecycleDecisionNote(eventInput.target.value)}
                    placeholder="Decision note"
                    maxLength={1000}
                  />
                  <Button
                    size="sm"
                    disabled={lifecycleSaving || lifecycleDecisionNote.trim().length < 5}
                    onClick={() => decideLifecycle(eventId, "approved")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={lifecycleSaving || lifecycleDecisionNote.trim().length < 5}
                    onClick={() => decideLifecycle(eventId, "rejected")}
                  >
                    Reject
                  </Button>
                </div>
              )}
              {canApproveLifecycle && status === "approved" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={lifecycleSaving || effectiveDate > localDateInputValue()}
                  onClick={() => applyLifecycle(eventId)}
                >
                  Apply effective change
                </Button>
              )}
            </div>
          );
        })}
      </section>
      <DialogFooter>
        <Button variant="outline" onClick={() => setLifecycleEmployee(null)}>
          Close
        </Button>
      </DialogFooter>
    </>
  );
}
