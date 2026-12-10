import { useState } from "react";
import { Check, Plus, RefreshCw, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { ApprovalTimeline } from "@/features/approvals/ApprovalTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { hasPermission } from "@/lib/rbac";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useList } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { toast } from "sonner";

type ApprovalView = "my_pending" | "delegated_to_me" | "history";
type ApproverType = "role" | "user" | "position";
type WorkflowStep = {
  stepOrder: number;
  approverType: ApproverType;
  approverId: string;
  minAmount: string;
  maxAmount: string;
  mode: "sequential" | "parallel";
  requireAll: boolean;
  escalationDays: string;
  escalationApproverType: ApproverType | "";
  escalationApproverId: string;
};
const EMPTY_WORKFLOW_ROWS: Array<Record<string, unknown>> = [];

const emptyStep = (stepOrder = 1): WorkflowStep => ({
  stepOrder,
  approverType: "role",
  approverId: "",
  minAmount: "0",
  maxAmount: "",
  mode: "sequential",
  requireAll: true,
  escalationDays: "",
  escalationApproverType: "",
  escalationApproverId: "",
});

const inboxViews: Array<{ value: ApprovalView; label: string }> = [
  { value: "my_pending", label: "My pending" },
  { value: "delegated_to_me", label: "Delegated to me" },
  { value: "history", label: "History" },
];

function formatAmount(value: unknown) {
  const amount = Number(value || 0);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(amount)
    : "KES 0.00";
}

export function ApprovalsPage() {
  const { token, user } = useAuth();
  const [viewParam, setViewParam] = useUrlSearchParam("view", "my_pending");
  const canManageWorkflows = Boolean(user && hasPermission(user, "foundation.edit"));
  const validTabs = [
    "my_pending",
    "delegated_to_me",
    "history",
    "delegations",
    ...(canManageWorkflows ? ["workflows"] : []),
  ];
  const activeTab = validTabs.includes(viewParam) ? viewParam : "my_pending";
  const view: ApprovalView = inboxViews.some((item) => item.value === viewParam)
    ? (viewParam as ApprovalView)
    : "my_pending";
  const approvalsQuery = useList(
    queryKeys.approvals.inbox(view),
    ({ signal }) => v1Api.platform.approvalInbox(token!, view, signal),
    { enabled: Boolean(token && user && hasPermission(user, "approvals.view")) },
  );
  const workflowsQuery = useList(
    queryKeys.approvals.workflows(),
    ({ signal }) => v1Api.platform.approvalWorkflows(token!, signal),
    { enabled: Boolean(token && canManageWorkflows) },
  );
  const delegationsQuery = useList(
    queryKeys.approvals.delegations(),
    ({ signal }) => v1Api.platform.approvalDelegations(token!, signal),
    { enabled: Boolean(token && user && hasPermission(user, "approvals.view")) },
  );
  const action = useAction({
    mutationFn: (input: { id: string; action: "approve" | "reject" }) =>
      v1Api.platform.approvalRequestAction(token!, input.id, { action: input.action }),
    invalidate: [
      queryKeys.approvals.inbox("my_pending"),
      queryKeys.approvals.inbox("delegated_to_me"),
      queryKeys.approvals.inbox("history"),
    ],
    onSuccess: (_result, variables) => toast.success(`Approval ${variables.action}d`),
  });
  const [selectedDocumentType, setSelectedDocumentType] = useState("");
  const [workflowName, setWorkflowName] = useState("");
  const [steps, setSteps] = useState<WorkflowStep[]>([emptyStep()]);
  const [delegateTo, setDelegateTo] = useState("");
  const [delegationStart, setDelegationStart] = useState(new Date().toISOString().slice(0, 16));
  const [delegationEnd, setDelegationEnd] = useState("");
  const saveWorkflow = useAction({
    mutationFn: () =>
      v1Api.platform.saveApprovalWorkflow(token!, selectedDocumentType, {
        name: workflowName.trim(),
        steps: steps.map((step) => ({
          stepOrder: step.stepOrder,
          approverType: step.approverType,
          approverId: step.approverId.trim(),
          minAmount: Number(step.minAmount || 0),
          maxAmount: step.maxAmount === "" ? null : Number(step.maxAmount),
          mode: step.mode,
          requireAll: step.requireAll,
          escalationDays: step.escalationDays === "" ? null : Number(step.escalationDays),
          escalationApproverType: step.escalationApproverType || null,
          escalationApproverId: step.escalationApproverId.trim() || null,
        })),
      }),
    invalidate: [queryKeys.approvals.workflows()],
    onSuccess: () => toast.success("Approval workflow saved"),
  });
  const createDelegation = useAction({
    mutationFn: () =>
      v1Api.platform.createApprovalDelegation(token!, {
        toUserId: delegateTo.trim(),
        startsAt: new Date(delegationStart).toISOString(),
        endsAt: new Date(delegationEnd).toISOString(),
      }),
    invalidate: [queryKeys.approvals.delegations()],
    onSuccess: () => {
      setDelegateTo("");
      toast.success("Approval delegation created");
    },
  });
  const workflowRows = workflowsQuery.data ?? EMPTY_WORKFLOW_ROWS;
  const isPendingView = view !== "history";
  const canAct = user && hasPermission(user, "approvals.approve");
  const workflowDocumentTypes = workflowRows
    .map((row) => String(row.documentType || ""))
    .filter(Boolean);

  const loadWorkflow = (documentType: string) => {
    setSelectedDocumentType(documentType);
    const workflow = workflowRows.find((row) => row.documentType === documentType);
    if (!workflow) {
      setWorkflowName("");
      setSteps([emptyStep()]);
      return;
    }
    setWorkflowName(String(workflow.name || ""));
    const loadedSteps = Array.isArray(workflow.steps)
      ? (workflow.steps as Array<Record<string, unknown>>)
      : [];
    setSteps(
      loadedSteps.map((step) => ({
        stepOrder: Number(step.stepOrder || 1),
        approverType: step.approverType as ApproverType,
        approverId: String(step.approverId || ""),
        minAmount: String(step.minAmount ?? 0),
        maxAmount: step.maxAmount == null ? "" : String(step.maxAmount),
        mode: step.mode === "parallel" ? "parallel" : "sequential",
        requireAll: step.requireAll !== false,
        escalationDays: step.escalationDays == null ? "" : String(step.escalationDays),
        escalationApproverType: (step.escalationApproverType as ApproverType) || "",
        escalationApproverId: String(step.escalationApproverId || ""),
      })),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals Inbox"
        description="Review assigned requests, delegated approvals, and decision history."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              void approvalsQuery.refetch();
              void workflowsQuery.refetch();
              void delegationsQuery.refetch();
            }}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        }
      />
      <Tabs value={activeTab} onValueChange={(next) => setViewParam(next)}>
        <TabsList className="flex h-auto flex-wrap">
          {inboxViews.map((item) => (
            <TabsTrigger key={item.value} value={item.value}>
              {item.label}
            </TabsTrigger>
          ))}
          <TabsTrigger value="delegations">Delegations</TabsTrigger>
          {canManageWorkflows && <TabsTrigger value="workflows">Workflow design</TabsTrigger>}
        </TabsList>
        {inboxViews.map((item) => (
          <TabsContent key={item.value} value={item.value} className="mt-4">
            {approvalsQuery.isPending ? (
              <Card>
                <CardContent className="p-6 text-sm text-muted-foreground">
                  Loading approval requests…
                </CardContent>
              </Card>
            ) : approvalsQuery.isError ? (
              <Card>
                <CardContent className="p-6 text-sm text-destructive">
                  {approvalsQuery.error.message}
                </CardContent>
              </Card>
            ) : (approvalsQuery.data ?? []).length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  No requests in this view.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {(approvalsQuery.data ?? []).map((request) => {
                  const requestId = String(request.id);
                  const actions = Array.isArray(request.actions)
                    ? (request.actions as Array<Record<string, unknown>>)
                    : [];
                  const canRespond = isPendingView && canAct && request.status === "pending";
                  return (
                    <Card key={requestId}>
                      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                        <div>
                          <CardTitle className="text-base">
                            {String(request.documentType || "Document")}
                          </CardTitle>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {String(request.documentId || "—")} · {formatAmount(request.amount)}
                          </p>
                        </div>
                        <StatusBadge status={String(request.status || "pending")} />
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid gap-3 text-sm sm:grid-cols-3">
                          <div>
                            <span className="text-muted-foreground">Requested by</span>
                            <p>{String(request.requestedBy || "—")}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Current step</span>
                            <p>{String(request.currentStep || "—")}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Submitted</span>
                            <p>
                              {request.requestedAt
                                ? new Date(String(request.requestedAt)).toLocaleString()
                                : "—"}
                            </p>
                          </div>
                        </div>
                        <div className="grid gap-4 border-t pt-4 sm:grid-cols-[1fr_auto]">
                          <ApprovalTimeline actions={actions} />
                          {canRespond && (
                            <div className="flex gap-2 sm:justify-end">
                              <Button
                                size="sm"
                                disabled={action.isPending}
                                onClick={() => action.mutate({ id: requestId, action: "approve" })}
                              >
                                <Check className="mr-1 h-4 w-4" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={action.isPending}
                                onClick={() => action.mutate({ id: requestId, action: "reject" })}
                              >
                                <X className="mr-1 h-4 w-4" />
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        ))}
        <TabsContent value="delegations" className="mt-4 space-y-4">
          {user && hasPermission(user, "approvals.create") && (
            <Card>
              <CardHeader>
                <CardTitle>Create delegation</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <Label htmlFor="delegate-user">Delegate user ID</Label>
                  <Input
                    id="delegate-user"
                    value={delegateTo}
                    onChange={(event) => setDelegateTo(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="delegate-start">Starts</Label>
                  <Input
                    id="delegate-start"
                    type="datetime-local"
                    value={delegationStart}
                    onChange={(event) => setDelegationStart(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="delegate-end">Ends</Label>
                  <Input
                    id="delegate-end"
                    type="datetime-local"
                    value={delegationEnd}
                    onChange={(event) => setDelegationEnd(event.target.value)}
                  />
                </div>
                <Button
                  className="sm:col-span-4 sm:justify-self-start"
                  disabled={!delegateTo || !delegationEnd || createDelegation.isPending}
                  onClick={() => createDelegation.mutate(undefined)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create delegation
                </Button>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>My delegations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {delegationsQuery.isPending ? (
                <p className="text-sm text-muted-foreground">Loading delegations…</p>
              ) : delegationsQuery.isError ? (
                <p className="text-sm text-destructive">{delegationsQuery.error.message}</p>
              ) : (delegationsQuery.data ?? []).length ? (
                (delegationsQuery.data ?? []).map((row) => (
                  <div
                    key={String(row.id)}
                    className="flex flex-wrap justify-between gap-2 rounded border p-3 text-sm"
                  >
                    <span>
                      {String(row.from_email || row.from_user_id)} →{" "}
                      {String(row.to_email || row.to_user_id)}
                    </span>
                    <span className="text-muted-foreground">
                      {new Date(String(row.starts_at)).toLocaleString()} –{" "}
                      {new Date(String(row.ends_at)).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No delegations found.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        {canManageWorkflows && (
          <TabsContent value="workflows" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Persisted workflows</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {workflowDocumentTypes.map((documentType) => (
                  <Button
                    key={documentType}
                    size="sm"
                    variant={selectedDocumentType === documentType ? "default" : "outline"}
                    onClick={() => loadWorkflow(documentType)}
                  >
                    {documentType}
                  </Button>
                ))}
                <Button size="sm" variant="outline" onClick={() => loadWorkflow("")}>
                  New workflow
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Workflow definition</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="workflow-type">Document type</Label>
                    <Input
                      id="workflow-type"
                      value={selectedDocumentType}
                      onChange={(event) => setSelectedDocumentType(event.target.value)}
                      placeholder="sales.discount"
                    />
                  </div>
                  <div>
                    <Label htmlFor="workflow-name">Workflow name</Label>
                    <Input
                      id="workflow-name"
                      value={workflowName}
                      onChange={(event) => setWorkflowName(event.target.value)}
                    />
                  </div>
                </div>
                {steps.map((step, index) => (
                  <div key={index} className="space-y-3 rounded-md border p-3">
                    <p className="text-sm font-semibold">Step {step.stepOrder}</p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <Label>Approver type</Label>
                        <select
                          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                          value={step.approverType}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, approverType: event.target.value as ApproverType }
                                  : item,
                              ),
                            )
                          }
                        >
                          <option value="role">Role</option>
                          <option value="user">User</option>
                          <option value="position">Position</option>
                        </select>
                      </div>
                      <div>
                        <Label>Approver ID / role name</Label>
                        <Input
                          value={step.approverId}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, approverId: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div>
                        <Label>Mode</Label>
                        <select
                          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                          value={step.mode}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, mode: event.target.value as WorkflowStep["mode"] }
                                  : item,
                              ),
                            )
                          }
                        >
                          <option value="sequential">Sequential</option>
                          <option value="parallel">Parallel</option>
                        </select>
                      </div>
                      <div>
                        <Label>Minimum amount</Label>
                        <Input
                          type="number"
                          min="0"
                          value={step.minAmount}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, minAmount: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div>
                        <Label>Maximum amount (optional)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={step.maxAmount}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, maxAmount: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="flex items-end gap-2">
                        <input
                          id={`require-all-${index}`}
                          type="checkbox"
                          checked={step.requireAll}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, requireAll: event.target.checked }
                                  : item,
                              ),
                            )
                          }
                        />
                        <Label htmlFor={`require-all-${index}`}>
                          Require all parallel approvers
                        </Label>
                      </div>
                      <div>
                        <Label>Escalate after days</Label>
                        <Input
                          type="number"
                          min="1"
                          value={step.escalationDays}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, escalationDays: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div>
                        <Label>Escalate to type</Label>
                        <select
                          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                          value={step.escalationApproverType}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? {
                                      ...item,
                                      escalationApproverType: event.target.value as
                                        ApproverType | "",
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          <option value="">Not configured</option>
                          <option value="role">Role</option>
                          <option value="user">User</option>
                          <option value="position">Position</option>
                        </select>
                      </div>
                      <div>
                        <Label>Escalation approver ID</Label>
                        <Input
                          value={step.escalationApproverId}
                          onChange={(event) =>
                            setSteps((current) =>
                              current.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, escalationApproverId: event.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      setSteps((current) => [...current, emptyStep(current.length + 1)])
                    }
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add step
                  </Button>
                  <Button
                    disabled={
                      !selectedDocumentType.trim() ||
                      !workflowName.trim() ||
                      steps.some((step) => !step.approverId.trim()) ||
                      saveWorkflow.isPending
                    }
                    onClick={() => saveWorkflow.mutate(undefined)}
                  >
                    Save workflow
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
