import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { FinanceWorkspace } from "@/lib/api-types";
import { KES } from "@/lib/format";

export function TrialBalanceTable({
  trialBalance,
}: {
  trialBalance: FinanceWorkspace["trialBalance"] | undefined;
}) {
  const lines = trialBalance?.lines ?? [];
  const totals = trialBalance?.totals;

  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-3 flex justify-between gap-3 text-sm font-medium">
          <span>Trial balance totals</span>
          <span>
            {KES(Number(totals?.period_debit || 0))} debit · {KES(Number(totals?.period_credit || 0))} credit
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Debit</TableHead>
                <TableHead className="text-right">Credit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((row) => (
                <TableRow key={row.account_code}>
                  <TableCell className="font-mono text-xs">{row.account_code}</TableCell>
                  <TableCell>{row.account_name}</TableCell>
                  <TableCell className="text-right">{KES(Number(row.period_debit || 0))}</TableCell>
                  <TableCell className="text-right">{KES(Number(row.period_credit || 0))}</TableCell>
                </TableRow>
              ))}
              {lines.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    No trial balance data for this period.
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
