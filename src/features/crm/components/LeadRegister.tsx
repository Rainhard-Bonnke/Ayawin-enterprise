import { Archive, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KES } from "@/lib/format";

export type CrmLeadRow = Record<string, unknown>;

function value(row: CrmLeadRow, key: string, fallback = "—") {
  return String(row[key] ?? fallback);
}

function EmptyLeadRow({ message }: { message: string }) {
  return (
    <TableRow>
      <TableCell colSpan={6} className="h-20 text-center text-sm text-muted-foreground">
        {message}
      </TableCell>
    </TableRow>
  );
}

export function LeadRegister({
  leads,
  query,
  onQueryChange,
  loading,
  error,
  onRetry,
  canManage,
  onStageChange,
  onConvert,
  onArchive,
}: {
  leads: CrmLeadRow[];
  query: string;
  onQueryChange: (query: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  canManage: boolean;
  onStageChange: (lead: CrmLeadRow, status: string) => void;
  onConvert: (lead: CrmLeadRow) => void;
  onArchive: (lead: CrmLeadRow) => void;
}) {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Lead register</h2>
          <Input
            className="max-w-xs"
            placeholder="Search leads"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 p-3 text-sm text-destructive" role="alert">
            <span>{error}</span>
            <Button size="sm" variant="ghost" onClick={onRetry}>Retry</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lead</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Estimate</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => {
                const company = value(lead, "company_name");
                const status = value(lead, "status", "new");
                return (
                  <TableRow key={String(lead.id)}>
                    <TableCell className="font-medium">
                      {company}
                      <div className="text-xs text-muted-foreground">{value(lead, "lead_no")}</div>
                    </TableCell>
                    <TableCell>
                      {value(lead, "contact_name")}
                      <div className="text-xs text-muted-foreground">{value(lead, "email")}</div>
                    </TableCell>
                    <TableCell>{value(lead, "source")}</TableCell>
                    <TableCell>{KES(Number(lead.estimated_value || 0))}</TableCell>
                    <TableCell>
                      <select
                        aria-label={`Stage for ${company}`}
                        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                        value={status}
                        disabled={!canManage || status === "converted"}
                        onChange={(event) => onStageChange(lead, event.target.value)}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="lost">Lost</option>
                      </select>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {status !== "converted" && (
                          <Button size="sm" variant="outline" disabled={!canManage} onClick={() => onConvert(lead)}>
                            <UserPlus className="mr-1 h-4 w-4" />
                            Convert
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Archive ${company}`}
                          disabled={!canManage}
                          onClick={() => onArchive(lead)}
                        >
                          <Archive className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {loading && <EmptyLeadRow message="Loading leads…" />}
              {!loading && !error && leads.length === 0 && <EmptyLeadRow message="No leads match this search." />}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
