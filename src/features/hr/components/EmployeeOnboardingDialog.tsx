import type { Dispatch, SetStateAction } from "react";
import { StatusBadge } from "@/components/StatusBadge";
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
import { DocumentAttachmentsPanel } from "@/components/DocumentAttachmentsPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type EmployeeDocumentDraft = {
  document_type: string;
  document_name: string;
  expiry_date: string;
  status: string;
};

type EmployeeOnboardingDialogProps = {
  open: boolean;
  employeeName: string;
  employeeId?: string | null;
  onClose: () => void;
  checklist: Record<string, boolean>;
  setChecklist: Dispatch<SetStateAction<Record<string, boolean>>>;
  saving: boolean;
  onSaveChecklist: () => void;
  documents: Record<string, unknown>[];
  documentDraft: EmployeeDocumentDraft;
  onDocumentDraftChange: (field: keyof EmployeeDocumentDraft, value: string) => void;
  documentSaving: boolean;
  onAddDocument: () => void;
};

export function EmployeeOnboardingDialog({
  open,
  employeeName,
  employeeId,
  onClose,
  checklist,
  setChecklist,
  saving,
  onSaveChecklist,
  documents,
  documentDraft,
  onDocumentDraftChange,
  documentSaving,
  onAddDocument,
}: EmployeeOnboardingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Employee onboarding</DialogTitle>
          <DialogDescription>{employeeName}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-md border border-border p-3">
            <div className="mb-2 text-sm font-medium">Checklist</div>
            <div className="space-y-2">
              {Object.keys(checklist).length ? (
                Object.entries(checklist).map(([key, checked]) => (
                  <label key={key} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setChecklist((current) => ({ ...current, [key]: !current[key] }))
                      }
                    />
                    <span className="capitalize">{key.replaceAll("_", " ")}</span>
                  </label>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No checklist items are available yet for this employee.
                </p>
              )}
            </div>
            <div className="mt-3">
              <Button variant="outline" size="sm" onClick={onSaveChecklist}>
                {saving ? "Saving..." : "Save checklist"}
              </Button>
            </div>
          </div>

          {employeeId && (
            <DocumentAttachmentsPanel documentType="employee" documentId={employeeId} />
          )}

          <div className="rounded-md border border-border p-3">
            <div className="mb-3 text-sm font-medium">Documents</div>
            <div className="mb-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Document type</Label>
                <Input
                  value={documentDraft.document_type}
                  onChange={(event) => onDocumentDraftChange("document_type", event.target.value)}
                  placeholder="ID / certificate / contract"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Document name</Label>
                <Input
                  value={documentDraft.document_name}
                  onChange={(event) => onDocumentDraftChange("document_name", event.target.value)}
                  placeholder="Optional label"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Expiry</Label>
                <Input
                  type="date"
                  value={documentDraft.expiry_date}
                  onChange={(event) => onDocumentDraftChange("expiry_date", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={documentDraft.status}
                  onValueChange={(value) => onDocumentDraftChange("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={onAddDocument}>
              {documentSaving ? "Saving..." : "Add document"}
            </Button>

            <div className="mt-3 space-y-2">
              {documents.length ? (
                documents.map((document) => (
                  <div
                    key={String(document.id)}
                    className="rounded border border-border p-2 text-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">
                        {String(document.document_type || "Document")}
                      </span>
                      <StatusBadge status={String(document.status || "active")} />
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {document.document_name ? String(document.document_name) : "-"}
                      {document.expiry_date
                        ? ` · expires ${String(document.expiry_date).slice(0, 10)}`
                        : ""}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No employee documents have been added.
                </p>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
