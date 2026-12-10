import { Card, CardContent } from "@/components/ui/card";
import { KES } from "@/lib/format";

export function AccountingSummaryCards({ revenue, expenses, net, journalEntries }: {
  revenue: number;
  expenses: number;
  net: number;
  journalEntries: number;
}) {
  const values = [
    { label: "Revenue (period)", value: KES(revenue) },
    { label: "Expenses (period)", value: KES(expenses) },
    { label: "Net Result", value: KES(net) },
    { label: "Journal Entries", value: String(journalEntries) },
  ];
  return <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {values.map((item) => <Card key={item.label}><CardContent className="p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{item.label}</div>
      <div className="mt-1 text-2xl font-bold">{item.value}</div>
    </CardContent></Card>)}
  </div>;
}
