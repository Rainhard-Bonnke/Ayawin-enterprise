import { useState } from "react";
import { toast } from "sonner";
import { v1Api } from "@/lib/api-v1";
import type { EmployeeDocumentDraft } from "@/features/hr/components/EmployeeOnboardingDialog";
import type { LifecycleEmployee } from "@/features/hr/hooks/useEmployeeLifecycle";

const emptyDocumentDraft = (): EmployeeDocumentDraft => ({
  document_type: "",
  document_name: "",
  expiry_date: "",
  status: "active",
});

export function useEmployeeOnboarding(token: string | null) {
  const [onboardingEmployee, setOnboardingEmployee] = useState<LifecycleEmployee | null>(null);
  const [onboardingChecklist, setOnboardingChecklist] = useState<Record<string, boolean>>({});
  const [onboardingDocuments, setOnboardingDocuments] = useState<Record<string, unknown>[]>([]);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [documentDraft, setDocumentDraft] = useState<EmployeeDocumentDraft>(emptyDocumentDraft);
  const [documentSaving, setDocumentSaving] = useState(false);

  const openOnboarding = async (employee: LifecycleEmployee) => {
    setOnboardingEmployee(employee);
    setOnboardingChecklist({});
    setOnboardingDocuments([]);
    if (!token) return;
    try {
      const [onboarding, documents] = await Promise.all([
        v1Api.hr.employeeOnboarding(token, employee.id),
        v1Api.hr.employeeDocuments(token, employee.id),
      ]);
      const checklist =
        onboarding && typeof onboarding.checklist === "object" && onboarding.checklist
          ? (onboarding.checklist as Record<string, unknown>)
          : {};
      setOnboardingChecklist(
        Object.fromEntries(Object.entries(checklist).map(([key, value]) => [key, Boolean(value)])),
      );
      setOnboardingDocuments(documents);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to load employee onboarding details",
      );
    }
  };

  const saveOnboardingChecklist = async () => {
    if (!token || !onboardingEmployee) return;
    setOnboardingSaving(true);
    try {
      const checklistValues = Object.values(onboardingChecklist);
      const status =
        checklistValues.length && checklistValues.every(Boolean) ? "completed" : "in_progress";
      await v1Api.hr.updateEmployeeOnboarding(token, onboardingEmployee.id, {
        checklist: onboardingChecklist,
        document_metadata: onboardingDocuments,
        status,
      });
      toast.success("Onboarding checklist saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update onboarding checklist");
    } finally {
      setOnboardingSaving(false);
    }
  };

  const submitEmployeeDocument = async () => {
    if (!token || !onboardingEmployee) return;
    if (!documentDraft.document_type.trim()) {
      toast.error("Select a document type");
      return;
    }
    setDocumentSaving(true);
    try {
      await v1Api.hr.createEmployeeDocument(token, onboardingEmployee.id, {
        document_type: documentDraft.document_type,
        document_name: documentDraft.document_name || documentDraft.document_type,
        expiry_date: documentDraft.expiry_date || null,
        status: documentDraft.status,
      });
      const refreshed = await v1Api.hr.employeeDocuments(token, onboardingEmployee.id);
      setOnboardingDocuments(refreshed);
      setDocumentDraft(emptyDocumentDraft());
      toast.success("Employee document added");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to add employee document");
    } finally {
      setDocumentSaving(false);
    }
  };

  return {
    onboardingEmployee,
    setOnboardingEmployee,
    onboardingChecklist,
    setOnboardingChecklist,
    onboardingDocuments,
    onboardingSaving,
    documentDraft,
    setDocumentDraft,
    documentSaving,
    openOnboarding,
    saveOnboardingChecklist,
    submitEmployeeDocument,
  };
}
