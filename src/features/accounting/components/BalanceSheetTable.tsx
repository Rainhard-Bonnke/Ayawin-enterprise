import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { FinanceReportLine } from "@/lib/api-types";
import { KES } from "@/lib/format";

export function BalanceSheetTable({ lines }: { lines: FinanceReportLine[] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((row) => (
                <TableRow key={row.account_code}>
                  <TableCell>{row.account_code} · {row.account_name}</TableCell>
                  <TableCell className="capitalize">{row.account_type || "—"}</TableCell>
                  <TableCell className="text-right font-medium">
                    {KES(Number(row.balance || 0))}
                  </TableCell>
                </TableRow>
              ))}
              {lines.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                    No balance sheet data for this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
