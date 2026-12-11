import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DocumentAttachmentsPanel } from "@/components/DocumentAttachmentsPanel";

export const Route = createFileRoute("/_app/procurement/contracts-tenders")({
  component: ContractsAndTendersPage,
});

function ContractsAndTendersPage() {
  const [contractId, setContractId] = useState("");
  return (
    <div className="space-y-6 pb-8">
      <PageHeader title="Contracts and tenders" description="Manage contract records and supporting documents." />
      <Card>
        <CardHeader><CardTitle>Contract attachments</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="max-w-md space-y-1">
            <Label htmlFor="contract-document-id">Contract ID</Label>
            <Input id="contract-document-id" value={contractId} onChange={(event) => setContractId(event.target.value)}
              placeholder="Enter the persisted contract ID" />
          </div>
          <DocumentAttachmentsPanel documentType="contract" documentId={contractId || null} />
        </CardContent>
      </Card>
    </div>
  );
}
