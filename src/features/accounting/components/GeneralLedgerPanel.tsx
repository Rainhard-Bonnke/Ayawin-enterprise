import { ListPagination } from "@/components/ListPagination";
import { SearchBar } from "@/components/SearchBar";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KES } from "@/lib/format";
import type { AccountingJournalRow } from "@/lib/api-v1";
import { ArrowUpDown } from "lucide-react";

export function GeneralLedgerPanel({
  rows,
  query,
  sort,
  page,
  totalPages,
  totalRows,
  pageSize,
  onQueryChange,
  onSortChange,
  onPageChange,
}: {
  rows: AccountingJournalRow[];
  query: string;
  sort: string;
  page: number;
  totalPages: number;
  totalRows: number;
  pageSize: number;
  onQueryChange: (value: string) => void;
  onSortChange: (value: string) => void;
  onPageChange: (page: number) => void;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBar value={query} onChange={onQueryChange} placeholder="Search journal entries..." />
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger className="w-40" aria-label="Sort general ledger entries"><ArrowUpDown className="mr-2 h-4 w-4" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Sort by date</SelectItem>
              <SelectItem value="account">Sort by account</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Description</TableHead>
              <TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={`${row.d}-${row.a}-${index}`}>
                <TableCell className="text-xs">{row.d}</TableCell>
                <TableCell className="font-mono text-xs">{row.a}</TableCell>
                <TableCell className="text-xs">{row.desc}</TableCell>
                <TableCell className="text-right text-xs">{row.db ? KES(row.db) : "—"}</TableCell>
                <TableCell className="text-right text-xs">{row.cr ? KES(row.cr) : "—"}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                No journal entries match your filters.
              </TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <ListPagination page={page} totalPages={totalPages} totalItems={totalRows} pageSize={pageSize} onPageChange={onPageChange} />
      </CardContent>
    </Card>
  );
}
