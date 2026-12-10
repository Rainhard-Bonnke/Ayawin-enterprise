import { useState } from "react";
import { toast } from "sonner";
import { v1Api } from "@/lib/api-v1";

export type LifecycleEmployee = { id: string; name: string };

export type LifecycleForm = {
  basic_salary: string;
  house_allowance: string;
  transport_allowance: string;
  job_title: string;
  department: string;
  branch_id: string;
  reason: string;
};

const emptyLifecycleForm = (): LifecycleForm => ({
  basic_salary: "",
  house_allowance: "",
  transport_allowance: "",
  job_title: "",
  department: "",
  branch_id: "",
  reason: "",
});

export function buildLifecycleRequestedValues(
  eventType: string,
  form: LifecycleForm,
): Record<string, unknown> {
  if (eventType === "salary_change") {
    const values: Record<string, unknown> = { basic_salary: Number(form.basic_salary) };
    if (form.house_allowance !== "") values.house_allowance = Number(form.house_allowance);
    if (form.transport_allowance !== "")
      values.transport_allowance = Number(form.transport_allowance);
    return values;
  }

  if (eventType === "promotion") {
    const values: Record<string, unknown> = {};
    if (form.job_title.trim()) values.job_title = form.job_title.trim();
    if (form.department.trim()) values.department = form.department.trim();
    if (form.basic_salary !== "") values.basic_salary = Number(form.basic_salary);
    if (form.house_allowance !== "") values.house_allowance = Number(form.house_allowance);
    if (form.transport_allowance !== "")
      values.transport_allowance = Number(form.transport_allowance);
    return values;
  }

  if (eventType === "branch_transfer") return { branch_id: form.branch_id };
  if (eventType === "termination") return { reason: form.reason.trim() };
  return {};
}

type UseEmployeeLifecycleOptions = {
  token: string | null;
  localDateInputValue: () => string;
  refreshEmployees: () => Promise<void>;
};

export function useEmployeeLifecycle({
  token,
  localDateInputValue,
  refreshEmployees,
}: UseEmployeeLifecycleOptions) {
  const [lifecycleEmployee, setLifecycleEmployee] = useState<LifecycleEmployee | null>(null);
  const [lifecycleEvents, setLifecycleEvents] = useState<Record<string, unknown>[]>([]);
  const [branches, setBranches] = useState<Record<string, unknown>[]>([]);
  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [lifecycleSaving, setLifecycleSaving] = useState(false);
  const [lifecycleType, setLifecycleType] = useState("salary_change");
  const [lifecycleEffectiveDate, setLifecycleEffectiveDate] = useState(localDateInputValue());
  const [lifecycleForm, setLifecycleForm] = useState<LifecycleForm>(emptyLifecycleForm);
  const [lifecycleDecisionNote, setLifecycleDecisionNote] = useState("");

  const openLifecycle = async (employee: LifecycleEmployee) => {
    setLifecycleEmployee(employee);
    setLifecycleEvents([]);
    setLifecycleType("salary_change");
    setLifecycleEffectiveDate(localDateInputValue());
    setLifecycleForm(emptyLifecycleForm());
    setLifecycleDecisionNote("");
    if (!token) return;
    setLifecycleLoading(true);
    try {
      const [events, branchRows] = await Promise.all([
        v1Api.hr.lifecycleEvents(token, employee.id),
        v1Api.hr.branches(token),
      ]);
      setLifecycleEvents(events);
      setBranches(branchRows);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to load employee lifecycle history",
      );
    } finally {
      setLifecycleLoading(false);
    }
  };

  const refreshLifecycle = async (employeeId: string) => {
    if (!token) return;
    setLifecycleEvents(await v1Api.hr.lifecycleEvents(token, employeeId));
  };

  const submitLifecycleRequest = async () => {
    if (!token || !lifecycleEmployee) return;
    setLifecycleSaving(true);
    try {
      await v1Api.hr.requestLifecycleEvent(token, lifecycleEmployee.id, {
        event_type: lifecycleType,
        effective_date: lifecycleEffectiveDate,
        requested_values: buildLifecycleRequestedValues(lifecycleType, lifecycleForm),
      });
      await refreshLifecycle(lifecycleEmployee.id);
      toast.success("Lifecycle request submitted for independent review");
      setLifecycleForm(emptyLifecycleForm());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit lifecycle request");
    } finally {
      setLifecycleSaving(false);
    }
  };

  const decideLifecycle = async (eventId: string, decision: "approved" | "rejected") => {
    if (!token || !lifecycleEmployee) return;
    setLifecycleSaving(true);
    try {
      await v1Api.hr.decideLifecycleEvent(token, eventId, decision, lifecycleDecisionNote);
      await refreshLifecycle(lifecycleEmployee.id);
      setLifecycleDecisionNote("");
      toast.success(
        decision === "approved" ? "Lifecycle request approved" : "Lifecycle request rejected",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to decide lifecycle request");
    } finally {
      setLifecycleSaving(false);
    }
  };

  const applyLifecycle = async (eventId: string) => {
    if (!token || !lifecycleEmployee) return;
    setLifecycleSaving(true);
    try {
      await v1Api.hr.applyLifecycleEvent(token, eventId);
      await Promise.all([refreshLifecycle(lifecycleEmployee.id), refreshEmployees()]);
      toast.success("Approved lifecycle change applied");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to apply lifecycle change");
    } finally {
      setLifecycleSaving(false);
    }
  };

  return {
    lifecycleEmployee,
    setLifecycleEmployee,
    lifecycleEvents,
    branches,
    lifecycleLoading,
    lifecycleSaving,
    lifecycleType,
    setLifecycleType,
    lifecycleEffectiveDate,
    setLifecycleEffectiveDate,
    lifecycleForm,
    setLifecycleForm,
    lifecycleDecisionNote,
    setLifecycleDecisionNote,
    openLifecycle,
    submitLifecycleRequest,
    decideLifecycle,
    applyLifecycle,
  };
}
