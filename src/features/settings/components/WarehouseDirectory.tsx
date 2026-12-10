import { Card, CardContent } from "@/components/ui/card";
import { SearchBar } from "@/components/SearchBar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type WarehouseDirectoryRow = { id: string; name: string; location: string; manager: string };

export function WarehouseDirectory({ rows, query, onSearchChange }: {
  rows: WarehouseDirectoryRow[];
  query: string;
  onSearchChange: (query: string) => void;
}) {
  return <Card><CardContent className="p-4">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <SearchBar value={query} onChange={onSearchChange} placeholder="Search warehouse or manager..." />
      <div className="ml-auto text-xs text-muted-foreground">{rows.length} warehouses</div>
    </div>
    <Table>
      <TableHeader><TableRow><TableHead>Warehouse</TableHead><TableHead>Location</TableHead><TableHead>Manager</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((warehouse) => <TableRow key={warehouse.id}>
          <TableCell className="font-medium">{warehouse.name}</TableCell><TableCell>{warehouse.location}</TableCell><TableCell>{warehouse.manager}</TableCell>
        </TableRow>)}
        {!rows.length && <TableRow><TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">No warehouses match your filters.</TableCell></TableRow>}
      </TableBody>
    </Table>
  </CardContent></Card>;
}
