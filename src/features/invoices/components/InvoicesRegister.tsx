import { ArrowUpDown } from "lucide-react";
import { ListPagination } from "@/components/ListPagination";
import { SearchBar } from "@/components/SearchBar";
import { StatusBadge } from "@/components/StatusBadge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BackendInvoice } from "@/lib/api-types";
import { KES, fmtDate } from "@/lib/format";
import { invoiceRisk } from "@/lib/smartSignals";

type InvoicesRegisterProps = {
  query: string;
  sort: string;
  rows: BackendInvoice[];
  pageRows: BackendInvoice[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onQueryChange: (value: string) => void;
  onSortChange: (value: string) => void;
  onPageChange: (value: number) => void;
  onSelect: (invoice: BackendInvoice) => void;
};

export function InvoicesRegister({
  query, sort, rows, pageRows, loading, page, totalPages, totalItems, pageSize,
  onQueryChange, onSortChange, onPageChange, onSelect,
}: InvoicesRegisterProps) {
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <SearchBar value={query} onChange={onQueryChange} placeholder="Invoice # or customer..." />
        <div className="ml-auto">
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger className="w-44" aria-label="Sort invoices">
              <ArrowUpDown className="mr-2 h-4 w-4" /><SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Sort by date</SelectItem>
              <SelectItem value="total">Highest total</SelectItem>
              <SelectItem value="status">Sort by status</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice #</TableHead><TableHead>ETR / TIMS</TableHead>
            <TableHead>Customer (KRA PIN)</TableHead><TableHead>Date</TableHead><TableHead>Due</TableHead>
            <TableHead className="text-right">Excise</TableHead><TableHead className="text-right">Tax</TableHead>
            <TableHead className="text-right">Total</TableHead><TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && !rows.length ? (
            <TableRow><TableCell colSpan={9} className="py-8 text-center">
              <div className="mx-auto flex max-w-xs items-center justify-center gap-2 text-sm text-muted-foreground">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/25 border-t-primary" />
                Loading your latest invoices…
              </div>
            </TableCell></TableRow>
          ) : pageRows.map((invoice) => {
            const risk = invoiceRisk(invoice.status, invoice.due);
            return (
              <TableRow key={invoice.id} className="cursor-pointer hover:bg-muted/40" onClick={() => onSelect(invoice)}>
                <TableCell className="font-mono text-xs font-medium">{invoice.id}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {invoice.etr}<div className="mt-1 font-sans text-[10px] capitalize text-muted-foreground">eTIMS: {invoice.etimsStatus.replaceAll("_", " ")}</div>
                </TableCell>
                <TableCell><div className="font-medium">{invoice.customer}</div><div className="text-xs text-muted-foreground">{invoice.kraPin || "—"}</div></TableCell>
                <TableCell>{fmtDate(invoice.date)}</TableCell><TableCell>{fmtDate(invoice.due)}</TableCell>
                <TableCell className="text-right text-xs">{KES(invoice.excise)}</TableCell>
                <TableCell className="text-right text-xs">{KES(invoice.vat)}</TableCell>
                <TableCell className="text-right font-semibold">{KES(invoice.total)}</TableCell>
                <TableCell><div className="space-y-1"><StatusBadge status={invoice.status} /><div className={`text-[10px] ${risk.tone === "warning" ? "text-warning" : "text-muted-foreground"}`}>{risk.label}</div></div></TableCell>
              </TableRow>
            );
          })}
          {!loading && pageRows.length === 0 && <TableRow><TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">No invoices yet. Click New Invoice to create one.</TableCell></TableRow>}
        </TableBody>
      </Table>
      <ListPagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={onPageChange} />
    </div>
  );
}
