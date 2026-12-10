import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KES } from "@/lib/format";

export type AgingRow = { bucket: string; ar: number; ap: number };

export function AgingPanel({ rows }: { rows: AgingRow[] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Bucket</TableHead><TableHead className="text-right">Receivable</TableHead><TableHead className="text-right">Payable</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {rows.map((row) => <TableRow key={row.bucket}>
              <TableCell className="font-medium">{row.bucket}</TableCell>
              <TableCell className="text-right">{KES(row.ar)}</TableCell>
              <TableCell className="text-right">{KES(row.ap)}</TableCell>
            </TableRow>)}
            {rows.length === 0 && <TableRow>
              <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                No live receivables and payables aging data is available yet.
              </TableCell>
            </TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
