import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KES } from "@/lib/format";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ProfitLossPoint = { month: string; revenue: number; expenses: number };

export function ProfitLossChart({ data }: { data: ProfitLossPoint[] }) {
  return <Card>
    <CardHeader><CardTitle>Profit &amp; Loss - Last 5 months</CardTitle></CardHeader>
    <CardContent className="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="month" fontSize={12} />
          <YAxis fontSize={12} tickFormatter={(value) => `${value / 1000000}M`} />
          <Tooltip formatter={(value: number) => KES(value)} />
          <Bar dataKey="revenue" fill="var(--navy)" radius={[6, 6, 0, 0]} />
          <Bar dataKey="expenses" fill="var(--gold)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </CardContent>
  </Card>;
}
