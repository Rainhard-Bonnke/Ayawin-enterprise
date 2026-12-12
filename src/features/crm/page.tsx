
import { useState } from "react";
import { Archive, Check, CircleDollarSign, Plus, RefreshCw, Send } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import {
  normalizeMasterCustomer,
  normalizeMasterItem,
  normalizeMasterWarehouse,
  v1Api,
} from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { useAction, useList } from "@/lib/queryHooks";
import { KES } from "@/lib/format";
import { useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { toast } from "sonner";
import { LeadRegister } from "./components/LeadRegister";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  crmActivitySchema,
  crmLeadSchema,
  crmOpportunitySchema,
  crmQuoteConversionSchema,
  crmQuoteSchema,
  type CrmActivityFormValues,
  type CrmLeadFormInput,
  type CrmLeadFormValues,
  type CrmOpportunityFormValues,
  type CrmQuoteConversionFormValues,
  type CrmQuoteFormValues,
} from "./schemas";



type Row = Record<string, unknown>;
const CRM_TAB_VALUES = ["leads", "opportunities", "quotes", "complaints", "customer360"] as const;
const text = (row: Row, key: string, fallback = "—") => String(row[key] ?? fallback);
const dateToday = () => new Date().toISOString().slice(0, 10);

export function CrmPage() {
  const { token, user } = useAuth();
  const canCreate = user?.role === "Admin" || user?.permissions?.includes("sales.create") === true;
  const [tab, setTab] = useValidatedUrlSearchParam("tab", CRM_TAB_VALUES, "leads");
  const [leadSearch, setLeadSearch] = useState("");
  const leadForm = useForm<CrmLeadFormInput, unknown, CrmLeadFormValues>({
    resolver: zodResolver(crmLeadSchema),
    defaultValues: { company_name: "", contact_name: "", email: "", phone: "", source: "", estimated_value: "" },
  });
  const opportunityForm = useForm<CrmOpportunityFormValues>({
    resolver: zodResolver(crmOpportunitySchema),
    defaultValues: { name: "", customer_id: "", lead_id: "", amount: "" },
  });
  const quoteForm = useForm<CrmQuoteFormValues>({
    resolver: zodResolver(crmQuoteSchema),
    defaultValues: { customer_id: "", opportunity_id: "", item_id: "", quantity: "1", discount_percent: "0", valid_until: "" },
  });
  const quoteConversionForm = useForm<CrmQuoteConversionFormValues>({
    resolver: zodResolver(crmQuoteConversionSchema),
    defaultValues: { warehouse_id: "", required_date: dateToday() },
  });
  const [convertingQuote, setConvertingQuote] = useState<Row | null>(null);
  const [complaintDraft, setComplaintDraft] = useState({
    customer_id: "",
    subject: "",
    description: "",
    sla_due_at: "",
  });
  const [customer360Id, setCustomer360Id] = useState("");
  const [visitDraft, setVisitDraft] = useState({
    customer_id: "",
    purpose: "",
    notes: "",
    outcome: "",
  });
  const activityForm = useForm<CrmActivityFormValues>({
    resolver: zodResolver(crmActivitySchema),
    defaultValues: { lead_id: "", subject: "", description: "" },
  });

  const crmQuery = useList(
    queryKeys.crm.leads({ q: leadSearch }),
    async ({ signal }) => {
      const [
        leadResult,
        opportunities,
        quoteResult,
        activities,
        customerRows,
        itemRows,
        warehouseRows,
        complaints,
        customerVisits,
      ] = await Promise.all([
        v1Api.crm.leads(token!, { q: leadSearch }, signal),
        v1Api.crm.opportunities(token!, signal),
        v1Api.crm.quotes(token!, {}, signal),
        v1Api.crm.activities(token!, {}, signal),
        v1Api.master.customers(token!, "", signal),
        v1Api.master.items(token!, 500, signal),
        v1Api.master.warehouses(token!, signal),
        v1Api.crm.complaints(token!, "", signal),
        v1Api.crm.customerVisits(token!, signal),
      ]);
      return {
        leads: leadResult.data,
        opportunities,
        quotes: quoteResult.data,
        activities,
        customers: customerRows.map(normalizeMasterCustomer),
        items: itemRows.map(normalizeMasterItem).filter((item) => item.is_active),
        warehouses: warehouseRows
          .map(normalizeMasterWarehouse)
          .filter((warehouse) => warehouse.is_active),
        complaints,
        visits: customerVisits,
      };
    },
    { enabled: Boolean(token) },
  );
  const data = crmQuery.data;
  const invalidate = [
    queryKeys.crm.leads({ q: leadSearch }),
    queryKeys.crm.opportunities(),
    queryKeys.crm.quotes(),
    queryKeys.crm.activities(),
  ];
  const createLead = useAction({
    mutationFn: (body: Row) => v1Api.crm.createLead(token!, body),
    invalidate,
  });
  const updateLead = useAction({
    mutationFn: (input: { id: string; body: Row }) =>
      v1Api.crm.updateLead(token!, input.id, input.body),
    invalidate,
  });
  const archiveLead = useAction({
    mutationFn: (id: string) => v1Api.crm.archiveLead(token!, id),
    invalidate,
  });
  const convertLead = useAction({
    mutationFn: (id: string) => v1Api.crm.convertLead(token!, id),
    invalidate: [...invalidate, queryKeys.customers.list()],
  });
  const createOpportunity = useAction({
    mutationFn: (body: Row) => v1Api.crm.createOpportunity(token!, body),
    invalidate,
  });
  const updateOpportunity = useAction({
    mutationFn: (input: { id: string; body: Row }) =>
      v1Api.crm.updateOpportunity(token!, input.id, input.body),
    invalidate,
  });
  const archiveOpportunity = useAction({
    mutationFn: (id: string) => v1Api.crm.archiveOpportunity(token!, id),
    invalidate,
  });
  const createActivity = useAction({
    mutationFn: (body: Row) => v1Api.crm.createActivity(token!, body),
    invalidate,
  });
  const createQuote = useAction({
    mutationFn: (body: Row) => v1Api.crm.createQuote(token!, body),
    invalidate,
  });
  const quoteAction = useAction({
    mutationFn: (input: { id: string; action: "send" | "accept" | "reject" }) =>
      v1Api.crm.updateQuote(token!, input.id, input.action),
    invalidate,
  });
  const convertQuote = useAction({
    mutationFn: (input: { id: string; warehouse_id: string; required_date: string }) =>
      v1Api.crm.convertQuote(token!, input.id, {
        warehouse_id: input.warehouse_id,
        required_date: input.required_date,
      }),
    invalidate: [...invalidate, queryKeys.sales.orderLists()],
  });
  const reviseQuote = useAction({
    mutationFn: (input: { id: string; body: Row }) =>
      v1Api.crm.reviseQuote(token!, input.id, input.body),
    invalidate,
  });
  const expireQuotes = useAction({
    mutationFn: () => v1Api.crm.expireQuotes(token!),
    invalidate,
  });
  const createComplaint = useAction({
    mutationFn: (body: Row) => v1Api.crm.createComplaint(token!, body),
    invalidate: [...invalidate],
  });
  const createCustomerVisit = useAction({
    mutationFn: (body: Row) => v1Api.crm.createCustomerVisit(token!, body),
    invalidate,
  });
  const updateComplaint = useAction({
    mutationFn: (input: { id: string; body: Row }) =>
      v1Api.crm.updateComplaint(token!, input.id, input.body),
    invalidate,
  });
  const customer360Query = useList(
    queryKeys.crm.customer360(customer360Id),
    ({ signal }) => v1Api.crm.customer360(token!, customer360Id, signal),
    { enabled: Boolean(token && customer360Id) },
  );

  const run = async (label: string, action: () => Promise<unknown>, after?: () => void) => {
    try {
      await action();
      after?.();
      toast.success(label);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save CRM changes");
    }
  };

  const addLead = (values: CrmLeadFormValues) => {
    void run(
      "Lead created",
      () =>
        createLead.mutateAsync({
          company_name: values.company_name,
          contact_name: values.contact_name || undefined,
          email: values.email || undefined,
          phone: values.phone || undefined,
          source: values.source || "manual",
          estimated_value: values.estimated_value ? Number(values.estimated_value) : 0,
        }),
      () => leadForm.reset(),
    );
  };

  const addOpportunity = (values: CrmOpportunityFormValues) => {
    void run(
      "Opportunity created",
      () =>
        createOpportunity.mutateAsync({
          name: values.name,
          customer_id: values.customer_id || null,
          lead_id: values.lead_id || null,
          amount: values.amount ? Number(values.amount) : 0,
          stage: "prospecting",
          probability: 10,
        }),
      () => opportunityForm.reset(),
    );
  };

  const addQuote = (values: CrmQuoteFormValues) => {
    void run(
      "Quotation created with server-calculated price and tax",
      () =>
        createQuote.mutateAsync({
          customer_id: values.customer_id,
          opportunity_id: values.opportunity_id || null,
          quote_date: dateToday(),
          valid_until: values.valid_until || null,
          lines: [{ item_id: values.item_id, quantity: Number(values.quantity), discount_percent: Number(values.discount_percent) }],
        }),
      () => quoteForm.reset(),
    );
  };

  const addActivity = (values: CrmActivityFormValues) => {
    void run(
      "CRM activity saved",
      () =>
        createActivity.mutateAsync({
          lead_id: values.lead_id || null,
          activity_type: "note",
          subject: values.subject,
          description: values.description || null,
        }),
      () => activityForm.reset(),
    );
  };

  const changeLeadStatus = (lead: Row, status: string) => {
    void run("Lead updated", () =>
      updateLead.mutateAsync({ id: String(lead.id), body: { status } }),
    );
  };

  const moveOpportunity = (opportunity: Row, stage: string) => {
    const lostReason =
      stage === "lost" ? window.prompt("Reason for losing this opportunity")?.trim() : undefined;
    if (stage === "lost" && !lostReason) return;
    const probability =
      stage === "won" ? 100 : stage === "lost" ? 0 : Number(opportunity.probability || 10);
    void run("Opportunity updated", () =>
      updateOpportunity.mutateAsync({
        id: String(opportunity.id),
        body: { stage, probability, ...(lostReason ? { lost_reason: lostReason } : {}) },
      }),
    );
  };

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        title="CRM & quotations"
        description="Track prospects, manage sales opportunities, and turn accepted quotations into controlled sales orders."
        actions={
          <Button
            variant="outline"
            disabled={crmQuery.isFetching}
            onClick={() => void crmQuery.refetch()}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${crmQuery.isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />
      {crmQuery.isError && (
        <p role="alert" className="text-sm text-destructive">
          {crmQuery.error.message}{" "}
          <Button size="sm" variant="ghost" onClick={() => void crmQuery.refetch()}>
            Retry
          </Button>
        </p>
      )}
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="leads">Leads & activity</TabsTrigger>
          <TabsTrigger value="opportunities">Opportunities</TabsTrigger>
          <TabsTrigger value="quotes">Quotations</TabsTrigger>
          <TabsTrigger value="complaints">Complaints</TabsTrigger>
          <TabsTrigger value="customer360">Customer 360</TabsTrigger>
        </TabsList>
        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">Add a lead</h2>
              <form onSubmit={leadForm.handleSubmit(addLead)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                <FormField label="Organization" error={leadForm.formState.errors.company_name?.message}>
                  <Input id="crm-organization" {...leadForm.register("company_name")} aria-invalid={Boolean(leadForm.formState.errors.company_name)} />
                </FormField>
                <FormField label="Contact" error={leadForm.formState.errors.contact_name?.message}>
                  <Input id="crm-contact" {...leadForm.register("contact_name")} aria-invalid={Boolean(leadForm.formState.errors.contact_name)} />
                </FormField>
                <FormField label="Email" error={leadForm.formState.errors.email?.message}>
                  <Input id="crm-email" type="email" {...leadForm.register("email")} aria-invalid={Boolean(leadForm.formState.errors.email)} />
                </FormField>
                <FormField label="Phone" error={leadForm.formState.errors.phone?.message}>
                  <Input id="crm-phone" {...leadForm.register("phone")} aria-invalid={Boolean(leadForm.formState.errors.phone)} />
                </FormField>
                <FormField label="Source" error={leadForm.formState.errors.source?.message}>
                  <Input id="crm-source" {...leadForm.register("source")} placeholder="Referral, event..." aria-invalid={Boolean(leadForm.formState.errors.source)} />
                </FormField>
                <FormField label="Estimated value" error={leadForm.formState.errors.estimated_value?.message}>
                  <Input id="crm-estimated-value" inputMode="decimal" {...leadForm.register("estimated_value")} aria-invalid={Boolean(leadForm.formState.errors.estimated_value)} />
                </FormField>
                <Button
                  type="submit"
                  disabled={!canCreate || createLead.isPending}
                  className="sm:col-span-2 xl:col-span-6"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create lead
                </Button>
              </form>
            </CardContent>
          </Card>
          <LeadRegister
            leads={data?.leads || []}
            query={leadSearch}
            onQueryChange={setLeadSearch}
            loading={crmQuery.isPending}
            error={crmQuery.error instanceof Error ? crmQuery.error.message : null}
            onRetry={() => void crmQuery.refetch()}
            canManage={Boolean(canCreate)}
            onStageChange={changeLeadStatus}
            onConvert={(lead) =>
              void run("Lead converted to customer and opportunity", () =>
                convertLead.mutateAsync(String(lead.id)),
              )
            }
            onArchive={(lead) =>
              void run("Lead archived", () => archiveLead.mutateAsync(String(lead.id)))
            }
          />
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">Log CRM activity</h2>
              <form onSubmit={activityForm.handleSubmit(addActivity)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="activity-lead">Lead</Label>
                  <select
                    id="activity-lead"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...activityForm.register("lead_id")}
                  >
                    <option value="">No linked lead</option>
                    {(data?.leads || []).map((lead) => (
                      <option key={String(lead.id)} value={String(lead.id)}>
                        {text(lead, "company_name")}
                      </option>
                    ))}
                  </select>
                </div>
                <FormField label="Subject" error={activityForm.formState.errors.subject?.message}>
                  <Input id="crm-subject" {...activityForm.register("subject")} aria-invalid={Boolean(activityForm.formState.errors.subject)} />
                </FormField>
                <FormField label="Notes" error={activityForm.formState.errors.description?.message}>
                  <Input id="crm-notes" {...activityForm.register("description")} aria-invalid={Boolean(activityForm.formState.errors.description)} />
                </FormField>
                <Button type="submit" disabled={!canCreate || createActivity.isPending}>
                  Save activity
                </Button>
              </form>
              <div className="max-h-56 overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(data?.activities || []).slice(0, 20).map((activity) => (
                      <TableRow key={String(activity.id)}>
                        <TableCell>{text(activity, "activity_date").slice(0, 10)}</TableCell>
                        <TableCell>{text(activity, "activity_type")}</TableCell>
                        <TableCell>{text(activity, "subject")}</TableCell>
                        <TableCell>{text(activity, "description")}</TableCell>
                      </TableRow>
                    ))}
                    {!data?.activities?.length && (
                      <EmptyRow colSpan={4} text="No activities recorded." />
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="complaints" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">Log a complaint</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="complaint-customer">Customer</Label>
                  <select id="complaint-customer" className="h-10 w-full rounded-md border px-3 text-sm"
                    value={complaintDraft.customer_id}
                    onChange={(event) => setComplaintDraft({ ...complaintDraft, customer_id: event.target.value })}>
                    <option value="">Optional customer</option>
                    {(data?.customers || []).map((customer) => (
                      <option key={customer.id} value={customer.id}>{customer.name}</option>
                    ))}
                  </select>
                </div>
                <FormField label="Subject">
                  <Input id="complaint-subject" value={complaintDraft.subject}
                    onChange={(event) => setComplaintDraft({ ...complaintDraft, subject: event.target.value })} />
                </FormField>
                <FormField label="Description">
                  <Input id="complaint-description" value={complaintDraft.description}
                    onChange={(event) => setComplaintDraft({ ...complaintDraft, description: event.target.value })} />
                </FormField>
                <FormField label="SLA due">
                  <Input id="complaint-sla" type="datetime-local" value={complaintDraft.sla_due_at}
                    onChange={(event) => setComplaintDraft({ ...complaintDraft, sla_due_at: event.target.value })} />
                </FormField>
                <Button type="button" disabled={!canCreate || !complaintDraft.subject}
                  onClick={() => void run("Complaint logged", async () => {
                    await createComplaint.mutateAsync({
                      ...complaintDraft,
                      sla_due_at: complaintDraft.sla_due_at || null,
                    });
                    setComplaintDraft({ customer_id: "", subject: "", description: "", sla_due_at: "" });
                  })}>
                  Log complaint
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="overflow-x-auto p-4">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Reference</TableHead><TableHead>Customer</TableHead><TableHead>Subject</TableHead><TableHead>Owner</TableHead><TableHead>SLA</TableHead><TableHead>Status</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {(data?.complaints || []).map((complaint) => (
                    <TableRow key={String(complaint.id)}>
                      <TableCell className="font-mono text-xs">{text(complaint, "complaint_no")}</TableCell>
                      <TableCell>{text(complaint, "customer_name")}</TableCell>
                      <TableCell>{text(complaint, "subject")}</TableCell>
                      <TableCell>{text(complaint, "owner_name")}</TableCell>
                      <TableCell>{text(complaint, "sla_due_at").slice(0, 16)}</TableCell>
                      <TableCell>
                        <select aria-label={`Status for ${text(complaint, "complaint_no")}`} className="h-9 rounded-md border px-2 text-sm"
                          value={String(complaint.status)} disabled={!canCreate}
                          onChange={(event) => void run("Complaint updated", () =>
                            updateComplaint.mutateAsync({ id: String(complaint.id), body: { status: event.target.value } }))}>
                          <option value="open">Open</option>
                          <option value="investigating">Investigating</option>
                          <option value="resolved">Resolved</option>
                          <option value="closed">Closed</option>
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.complaints?.length && <EmptyRow colSpan={6} text="No complaints recorded." />}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="customer360" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="customer-360">Customer</Label>
                  <select id="customer-360" className="h-10 min-w-64 rounded-md border px-3 text-sm"
                    value={customer360Id} onChange={(event) => setCustomer360Id(event.target.value)}>
                    <option value="">Select customer</option>
                    {(data?.customers || []).map((customer) => (
                      <option key={customer.id} value={customer.id}>{customer.name}</option>
                    ))}
                  </select>
                </div>
                {customer360Query.isFetching && <span className="text-sm text-muted-foreground">Loading…</span>}
              </div>
              <Card>
                <CardContent className="space-y-3 p-3">
                  <h3 className="font-medium">Log customer visit</h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="visit-customer">Customer</Label>
                      <select id="visit-customer" className="h-10 w-full rounded-md border px-3 text-sm"
                        value={visitDraft.customer_id}
                        onChange={(event) => setVisitDraft({ ...visitDraft, customer_id: event.target.value })}>
                        <option value="">Select customer</option>
                        {(data?.customers || []).map((customer) => (
                          <option key={customer.id} value={customer.id}>{customer.name}</option>
                        ))}
                      </select>
                    </div>
                    <FormField label="Purpose">
                      <Input id="visit-purpose" value={visitDraft.purpose}
                        onChange={(event) => setVisitDraft({ ...visitDraft, purpose: event.target.value })} />
                    </FormField>
                    <FormField label="Notes">
                      <Input id="visit-notes" value={visitDraft.notes}
                        onChange={(event) => setVisitDraft({ ...visitDraft, notes: event.target.value })} />
                    </FormField>
                    <FormField label="Outcome">
                      <Input id="visit-outcome" value={visitDraft.outcome}
                        onChange={(event) => setVisitDraft({ ...visitDraft, outcome: event.target.value })} />
                    </FormField>
                  </div>
                  <Button type="button" disabled={!canCreate || !visitDraft.customer_id || !visitDraft.purpose}
                    onClick={() => void run("Customer visit logged", async () => {
                      await createCustomerVisit.mutateAsync(visitDraft);
                      setVisitDraft({ customer_id: "", purpose: "", notes: "", outcome: "" });
                    })}>Save visit</Button>
                  {(data?.visits || []).length > 0 && (
                    <div className="text-xs text-muted-foreground">
                      {(data?.visits as Record<string, unknown>[]).slice(0, 5).map((visit) =>
                        `${String(visit.visit_no)} · ${String(visit.customer_name || "Customer")}`
                      ).join("  |  ")}
                    </div>
                  )}
                </CardContent>
              </Card>
              {customer360Query.data && (
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["Customer", text(customer360Query.data.customer as Row, "name")],
                    ["Opportunities", String((customer360Query.data.opportunities as unknown[])?.length || 0)],
                    ["Quotations", String((customer360Query.data.quotations as unknown[])?.length || 0)],
                    ["Invoices", String((customer360Query.data.invoices as unknown[])?.length || 0)],
                    ["Activities", String((customer360Query.data.activities as unknown[])?.length || 0)],
                    ["Complaints", String((customer360Query.data.complaints as unknown[])?.length || 0)],
                  ].map(([label, value]) => (
                    <Card key={label}><CardContent className="p-3">
                      <p className="text-xs uppercase text-muted-foreground">{label}</p>
                      <p className="mt-1 font-semibold">{value}</p>
                    </CardContent></Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="opportunities" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <h2 className="font-semibold">Add an opportunity</h2>
              <form onSubmit={opportunityForm.handleSubmit(addOpportunity)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <FormField label="Opportunity" error={opportunityForm.formState.errors.name?.message}>
                  <Input id="crm-opportunity" {...opportunityForm.register("name")} aria-invalid={Boolean(opportunityForm.formState.errors.name)} />
                </FormField>
                <div className="space-y-1.5">
                  <Label htmlFor="opportunity-customer">Customer</Label>
                  <select
                    id="opportunity-customer"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...opportunityForm.register("customer_id")}
                  >
                    <option value="">No customer yet</option>
                    {(data?.customers || []).map((customer) => (
                      <option key={customer.id} value={String(customer.id)}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="opportunity-lead">Lead</Label>
                  <select
                    id="opportunity-lead"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...opportunityForm.register("lead_id")}
                  >
                    <option value="">No linked lead</option>
                    {(data?.leads || []).map((lead) => (
                      <option key={String(lead.id)} value={String(lead.id)}>
                        {text(lead, "company_name")}
                      </option>
                    ))}
                  </select>
                </div>
                <FormField label="Amount" error={opportunityForm.formState.errors.amount?.message}>
                  <Input id="crm-amount" inputMode="decimal" {...opportunityForm.register("amount")} aria-invalid={Boolean(opportunityForm.formState.errors.amount)} />
                </FormField>
                <Button type="submit" disabled={!canCreate || createOpportunity.isPending}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add
                </Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="overflow-x-auto p-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Opportunity</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Probability</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.opportunities || []).map((opportunity) => (
                    <TableRow key={String(opportunity.id)}>
                      <TableCell className="font-medium">
                        {text(opportunity, "name")}
                        <div className="text-xs text-muted-foreground">
                          {text(opportunity, "opportunity_no")}
                        </div>
                      </TableCell>
                      <TableCell>{text(opportunity, "customer_name")}</TableCell>
                      <TableCell>
                        <select
                          aria-label={`Stage for ${text(opportunity, "name")}`}
                          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                          value={String(opportunity.stage)}
                          disabled={!canCreate}
                          onChange={(event) => moveOpportunity(opportunity, event.target.value)}
                        >
                          <option value="prospecting">Prospecting</option>
                          <option value="qualification">Qualification</option>
                          <option value="proposal">Proposal</option>
                          <option value="negotiation">Negotiation</option>
                          <option value="won">Won</option>
                          <option value="lost">Lost</option>
                        </select>
                      </TableCell>
                      <TableCell>{Number(opportunity.probability || 0)}%</TableCell>
                      <TableCell className="text-right">
                        {KES(Number(opportunity.amount || 0))}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Archive ${text(opportunity, "name")}`}
                          disabled={!canCreate}
                          onClick={() =>
                            void run("Opportunity archived", () =>
                              archiveOpportunity.mutateAsync(String(opportunity.id)),
                            )
                          }
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.opportunities?.length && (
                    <EmptyRow colSpan={6} text="No opportunities recorded." />
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="quotes" className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Prepare a quotation</h2>
                <Button size="sm" variant="outline" disabled={!canCreate || expireQuotes.isPending}
                  onClick={() => void run("Expired quotations updated", () => expireQuotes.mutateAsync(undefined))}>
                  Expire overdue
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Prices and VAT are resolved from effective company rules when saved.
              </p>
              <form onSubmit={quoteForm.handleSubmit(addQuote)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
                <div className="space-y-1.5">
                  <Label htmlFor="quote-customer">Customer</Label>
                  <select
                    id="quote-customer"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...quoteForm.register("customer_id")}
                  >
                    <option value="">Select customer</option>
                    {(data?.customers || []).map((customer) => (
                      <option key={customer.id} value={String(customer.id)}>
                        {customer.name}
                      </option>
                    ))}
                  </select>
                </div>
                {quoteForm.formState.errors.customer_id && <p role="alert" className="text-xs text-destructive">{quoteForm.formState.errors.customer_id.message}</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="quote-opportunity">Opportunity</Label>
                  <select
                    id="quote-opportunity"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...quoteForm.register("opportunity_id")}
                  >
                    <option value="">No linked opportunity</option>
                    {(data?.opportunities || [])
                      .filter((opportunity) => !["won", "lost"].includes(String(opportunity.stage)))
                      .map((opportunity) => (
                        <option key={String(opportunity.id)} value={String(opportunity.id)}>
                          {text(opportunity, "name")}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="quote-item">Item</Label>
                  <select
                    id="quote-item"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...quoteForm.register("item_id")}
                  >
                    <option value="">Select item</option>
                    {(data?.items || []).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.item_code} · {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                {quoteForm.formState.errors.item_id && <p role="alert" className="text-xs text-destructive">{quoteForm.formState.errors.item_id.message}</p>}
                <FormField label="Quantity" error={quoteForm.formState.errors.quantity?.message}>
                  <Input id="crm-quantity" inputMode="decimal" {...quoteForm.register("quantity")} aria-invalid={Boolean(quoteForm.formState.errors.quantity)} />
                </FormField>
                <FormField label="Discount %" error={quoteForm.formState.errors.discount_percent?.message}>
                  <Input id="crm-discount" inputMode="decimal" {...quoteForm.register("discount_percent")} aria-invalid={Boolean(quoteForm.formState.errors.discount_percent)} />
                </FormField>
                <FormField label="Valid until" error={quoteForm.formState.errors.valid_until?.message}>
                  <Input id="crm-valid-until" type="date" {...quoteForm.register("valid_until")} aria-invalid={Boolean(quoteForm.formState.errors.valid_until)} />
                </FormField>
                <Button type="submit" disabled={!canCreate || createQuote.isPending}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create quote
                </Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3 overflow-x-auto p-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quote</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Valid until</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.quotes || []).map((quote) => (
                    <TableRow key={String(quote.id)}>
                      <TableCell className="font-mono text-xs">{text(quote, "quote_no")}</TableCell>
                      <TableCell>{text(quote, "customer_name")}</TableCell>
                      <TableCell>{text(quote, "quote_date").slice(0, 10)}</TableCell>
                      <TableCell>{text(quote, "valid_until").slice(0, 10)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{text(quote, "status")}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {KES(Number(quote.total_amount || 0))}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {["draft", "sent", "rejected"].includes(String(quote.status)) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={!canCreate}
                              onClick={() =>
                                void run("Quotation revision saved", async () => {
                                  if (!token) return;
                                  const full = await v1Api.crm.getQuote(token, String(quote.id));
                                  const lines = (Array.isArray(full.lines) ? full.lines : []).map((line) => ({
                                    item_id: String(line.item_id),
                                    quantity: Number(line.quantity),
                                    discount_percent: Number(line.discount_percent || 0),
                                  }));
                                  await reviseQuote.mutateAsync({
                                    id: String(quote.id),
                                    body: { lines, valid_until: quote.valid_until || null },
                                  });
                                })
                              }
                            >
                              Revise
                            </Button>
                          )}
                          {quote.status === "draft" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canCreate}
                              onClick={() =>
                                void run("Quotation sent", () =>
                                  quoteAction.mutateAsync({ id: String(quote.id), action: "send" }),
                                )
                              }
                            >
                              <Send className="mr-1 h-3.5 w-3.5" />
                              Send
                            </Button>
                          )}
                          {quote.status === "draft" || quote.status === "sent" ? (
                            <>
                              <Button
                                size="sm"
                                disabled={!canCreate}
                                onClick={() =>
                                  void run("Quotation accepted", () =>
                                    quoteAction.mutateAsync({
                                      id: String(quote.id),
                                      action: "accept",
                                    }),
                                  )
                                }
                              >
                                <Check className="mr-1 h-3.5 w-3.5" />
                                Accept
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={!canCreate}
                                onClick={() =>
                                  void run("Quotation rejected", () =>
                                    quoteAction.mutateAsync({
                                      id: String(quote.id),
                                      action: "reject",
                                    }),
                                  )
                                }
                              >
                                Reject
                              </Button>
                            </>
                          ) : null}
                          {quote.status === "accepted" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setConvertingQuote(quote);
                                quoteConversionForm.reset({ warehouse_id: "", required_date: String(quote.valid_until || dateToday()).slice(0, 10) });
                              }}
                            >
                              <CircleDollarSign className="mr-1 h-4 w-4" />
                              Convert
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!data?.quotes?.length && <EmptyRow colSpan={7} text="No quotations recorded." />}
                </TableBody>
              </Table>
              {convertingQuote && (
                <form
                  className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3"
                  onSubmit={quoteConversionForm.handleSubmit((values) => {
                    if (!token) return;
                    void run(
                      "Quotation converted to sales order",
                      () =>
                        convertQuote.mutateAsync({
                          id: String(convertingQuote.id),
                          warehouse_id: values.warehouse_id,
                          required_date: values.required_date,
                        }),
                      () => setConvertingQuote(null),
                    );
                  })}
                >
                  <div className="sm:col-span-3">
                    <h3 className="font-medium">
                      Convert {text(convertingQuote, "quote_no")} to an order
                    </h3>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quote-warehouse">Warehouse</Label>
                    <select
                      id="quote-warehouse"
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      {...quoteConversionForm.register("warehouse_id")}
                    >
                      <option value="">Select warehouse</option>
                      {(data?.warehouses || []).map((warehouse) => (
                        <option key={String(warehouse.id)} value={String(warehouse.id)}>
                          {warehouse.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {quoteConversionForm.formState.errors.warehouse_id && <p role="alert" className="text-xs text-destructive">{quoteConversionForm.formState.errors.warehouse_id.message}</p>}
                  <FormField label="Required delivery date" error={quoteConversionForm.formState.errors.required_date?.message}>
                    <Input id="crm-required-delivery-date" type="date" {...quoteConversionForm.register("required_date")} aria-invalid={Boolean(quoteConversionForm.formState.errors.required_date)} />
                  </FormField>
                  <div className="flex items-end gap-2">
                    <Button type="submit" disabled={convertQuote.isPending}>
                      Create sales order
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setConvertingQuote(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const id = `crm-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
      />
    </div>
  );
}

function FormField({ children, label, error }: { children: React.ReactNode; label: string; error?: string }) {
  const id = `crm-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function EmptyRow({ colSpan, text: message }: { colSpan: number; text: string }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="h-20 text-center text-sm text-muted-foreground">
        {message}
      </TableCell>
    </TableRow>
  );
}
