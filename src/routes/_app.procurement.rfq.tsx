import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useList, useAction } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/procurement/rfq")({
  component: RfqPage,
});

function RfqPage() {
  const { token } = useAuth();
  const [rfqNo, setRfqNo] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [minimumQuotes, setMinimumQuotes] = useState("3");
  const rfqs = useList(
    queryKeys.procurement.rfqs(),
    ({ signal }) => v1Api.procurement.rfqs(token!, signal),
    { enabled: Boolean(token) },
  );
  const create = useAction({
    mutationFn: () => v1Api.procurement.createRfq(token!, {
      rfq_no: rfqNo || undefined,
      due_date: dueDate || undefined,
      minimum_quotes: Number(minimumQuotes),
      vendor_ids: [],
    }),
    invalidate: [queryKeys.procurement.rfqs()],
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Requests for quotation" description="Invite suppliers, record quotations and award with an approval trail." />
      <Card>
        <CardHeader><CardTitle>Create RFQ</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div><Label htmlFor="rfq-no">RFQ number</Label><Input id="rfq-no" value={rfqNo} onChange={(event) => setRfqNo(event.target.value)} /></div>
          <div><Label htmlFor="rfq-due">Due date</Label><Input id="rfq-due" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></div>
          <div><Label htmlFor="rfq-min">Minimum quotes</Label><Input id="rfq-min" type="number" min="1" value={minimumQuotes} onChange={(event) => setMinimumQuotes(event.target.value)} /></div>
          <Button type="button" disabled={create.isPending} onClick={async () => {
            try { await create.mutateAsync(); toast.success("RFQ created"); setRfqNo(""); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Unable to create RFQ"); }
          }}>{create.isPending ? "Creating..." : "Create RFQ"}</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>RFQ register</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>RFQ</TableHead><TableHead>Status</TableHead><TableHead>Due</TableHead><TableHead>Participants</TableHead><TableHead>Quotes</TableHead></TableRow></TableHeader>
            <TableBody>
              {(rfqs.data ?? []).map((row) => (
                <TableRow key={String(row.id)}>
                  <TableCell>{String(row.rfq_no)}</TableCell>
                  <TableCell>{String(row.status)}</TableCell>
                  <TableCell>{row.due_date ? String(row.due_date).slice(0, 10) : "-"}</TableCell>
                  <TableCell>{String(row.participant_count || 0)}</TableCell>
                  <TableCell>{String(row.quote_count || 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
