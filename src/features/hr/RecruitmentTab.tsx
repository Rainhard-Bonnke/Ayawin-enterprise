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
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useAction, useList } from "@/lib/queryHooks";
import { toast } from "sonner";

type RecruitmentRow = Record<string, unknown>;
type RecruitmentOverview = {
  requisitions: RecruitmentRow[];
  vacancies: RecruitmentRow[];
  candidates: RecruitmentRow[];
};

export function RecruitmentTab({ data }: { data: RecruitmentOverview }) {
  const {token}=useAuth();
  const [candidateId,setCandidateId]=useState("");
  const [scheduledAt,setScheduledAt]=useState("");
  const [offerNo,setOfferNo]=useState("");
  const [salary,setSalary]=useState("0");
  const interviews=useList(["hr","recruitment-interviews"],({signal})=>v1Api.hr.recruitmentInterviews(token!,signal),{enabled:Boolean(token)});
  const offers=useList(["hr","recruitment-offers"],({signal})=>v1Api.hr.recruitmentOffers(token!,signal),{enabled:Boolean(token)});
  const schedule=useAction({mutationFn:()=>v1Api.hr.createRecruitmentInterview(token!,{candidate_id:candidateId,scheduled_at:scheduledAt})});
  const createOffer=useAction({mutationFn:()=>v1Api.hr.createRecruitmentOffer(token!,{candidate_id:candidateId,offer_no:offerNo,proposed_salary:Number(salary)})});
  const openRoleCount = data.vacancies.filter(
    (row) => String(row.status || "open").toLowerCase() !== "closed",
  ).length;

  return (
    <TabsContent value="recruitment" className="mt-4">
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div><Label htmlFor="candidate-id">Candidate ID</Label><Input id="candidate-id" value={candidateId} onChange={(event)=>setCandidateId(event.target.value)} /></div>
          <div><Label htmlFor="interview-scheduled">Interview schedule</Label><Input id="interview-scheduled" type="datetime-local" value={scheduledAt} onChange={(event)=>setScheduledAt(event.target.value)} /></div>
          <Button type="button" disabled={!token || schedule.isPending} onClick={() => {
            void (async () => {
              try {
                await schedule.mutateAsync();
                await interviews.refetch();
                toast.success("Interview scheduled");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Unable to schedule interview");
              }
            })();
          }}>Schedule interview</Button>
          <div><Label htmlFor="offer-no">Offer number</Label><Input id="offer-no" value={offerNo} onChange={(event)=>setOfferNo(event.target.value)} /></div>
          <div><Label htmlFor="offer-salary">Proposed salary</Label><Input id="offer-salary" type="number" value={salary} onChange={(event)=>setSalary(event.target.value)} /></div>
          <Button type="button" variant="outline" disabled={!token || createOffer.isPending} onClick={() => {
            void (async () => {
              try {
                await createOffer.mutateAsync();
                await offers.refetch();
                toast.success("Offer created");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Unable to create offer");
              }
            })();
          }}>Create offer</Button>
        </CardContent>
      </Card>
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
