import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";
import { DocumentAttachmentsPanel } from "@/components/DocumentAttachmentsPanel";

type RecruitmentRow = Record<string, unknown>;
type RecruitmentOverview = {
  requisitions: RecruitmentRow[];
  vacancies: RecruitmentRow[];
  candidates: RecruitmentRow[];
};

export function RecruitmentTab({ data }: { data: RecruitmentOverview }) {
  const openRoleCount = data.vacancies.filter(
    (row) => String(row.status || "open").toLowerCase() !== "closed",
  ).length;

  return (
    <TabsContent value="recruitment" className="mt-4">
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Requisitions", data.requisitions.length],
              ["Vacancies", data.vacancies.length],
              ["Candidates", data.candidates.length],
              ["Open roles", openRoleCount],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-md border border-border p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 text-2xl font-bold">{String(value)}</div>
              </div>
            ))}
          </div>
          <div className="mb-3 text-sm text-muted-foreground">
            Open requisitions and candidate pipeline.
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Headcount</TableHead>
                <TableHead>Urgency</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.requisitions.length ? (
                data.requisitions.slice(0, 8).map((row) => (
                  <TableRow key={String(row.id)}>
                    <TableCell className="font-medium">
                      {String(row.requisition_no || "REQ-")}
                    </TableCell>
                    <TableCell>{String(row.department_id || "-")}</TableCell>
                    <TableCell>{Number(row.headcount_needed || 1)}</TableCell>
                    <TableCell className="capitalize">{String(row.urgency || "normal")}</TableCell>
                    <TableCell>
                      <StatusBadge status={String(row.status || "draft")} />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No requisitions have been created in the live HR system yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {data.candidates.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {data.candidates.slice(0, 8).map((candidate) => (
                <DocumentAttachmentsPanel
                  key={String(candidate.id)}
                  documentType="candidate"
                  documentId={String(candidate.id)}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </TabsContent>
  );
}
