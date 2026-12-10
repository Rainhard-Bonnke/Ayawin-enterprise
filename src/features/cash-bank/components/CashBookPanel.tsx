import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CashBookResponse } from "@/lib/api-v1";

type CashBookAccount = CashBookResponse["accounts"][number];

function formatMoney(value: number, currency = "KES") {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

export function CashBookPanel({
  startDate,
  endDate,
  accountId,
  accounts,
  lines,
  loading,
  error,
  selectedAccount,
  onStartDateChange,
  onEndDateChange,
  onAccountChange,
}: {
  startDate: string;
  endDate: string;
  accountId: string;
  accounts: CashBookResponse["accounts"];
  lines: CashBookResponse["lines"];
  loading: boolean;
  error: Error | null;
  selectedAccount: CashBookAccount | null;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onAccountChange: (id: string) => void;
}) {
  return <Card>
    <CardHeader><CardTitle>Cash book</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1"><Label htmlFor="cash-book-start">From</Label>
          <Input id="cash-book-start" type="date" value={startDate} onChange={(event) => onStartDateChange(event.target.value)} />
        </div>
        <div className="space-y-1"><Label htmlFor="cash-book-end">To</Label>
          <Input id="cash-book-end" type="date" value={endDate} onChange={(event) => onEndDateChange(event.target.value)} />
        </div>
        <div className="space-y-1"><Label htmlFor="cash-book-account">Cash or bank account</Label>
          <select id="cash-book-account" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={accountId} onChange={(event) => onAccountChange(event.target.value)}>
            <option value="all">All accounts</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>
              {account.account_code} - {account.account_name} ({account.currency_code})
            </option>)}
          </select>
        </div>
      </div>
      {startDate > endDate && <p role="alert" className="text-sm text-destructive">The start date must be on or before the end date.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {selectedAccount && <p className="text-sm text-muted-foreground">
        Opening balance on {startDate}: {formatMoney(Number(selectedAccount.opening_balance), selectedAccount.currency_code)}
      </p>}
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Journal</TableHead><TableHead>Reference</TableHead><TableHead>Description</TableHead>
            <TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Running balance</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {lines.map((line) => <TableRow key={`${line.journal_id}-${line.line_no}`}>
              <TableCell>{String(line.entry_date).slice(0, 10)}</TableCell>
              <TableCell><div className="font-medium">{line.account_code}</div><div className="text-xs text-muted-foreground">{line.account_name}</div></TableCell>
              <TableCell>{line.journal_no}</TableCell><TableCell>{line.reference_no || "-"}</TableCell>
              <TableCell className="min-w-52 whitespace-normal">{line.description}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(Number(line.debit), line.currency_code)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(Number(line.credit), line.currency_code)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatMoney(Number(line.running_balance), line.currency_code)}</TableCell>
            </TableRow>)}
            {!loading && !error && !lines.length && <TableRow><TableCell colSpan={8} className="h-20 text-center text-muted-foreground">
              No posted cash or bank journal lines match this period.
            </TableCell></TableRow>}
            {loading && <TableRow><TableCell colSpan={8} className="h-20 text-center text-muted-foreground">Loading cash book...</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Cash book entries include posted general-ledger journals only. Results are limited to 1,000 lines; narrow the date range or select one account for larger periods.
      </p>
    </CardContent>
  </Card>;
}
