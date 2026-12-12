import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { exportWorkbook } from "@/lib/excel";
import { toast } from "sonner";

function defaultDates() {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: from.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  };
}

export function SalesReportsPage() {
  const { token } = useAuth();
  const defaults = useMemo(defaultDates, []);
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [dimension, setDimension] = useState("customer");

  const analytics = useList(
    queryKeys.salesReports.list({ report: "sales-analytics", period_start: from, period_end: to, dimension }),
    ({ signal }) => v1Api.reports.salesAnalytics(token!, { period_start: from, period_end: to, dimension }, signal),
    { enabled: Boolean(token) },
  );
  const rows = analytics.data?.rows ?? [];

  const exportRows = () => [
    ...rows,
    { dimension: "Returns", gross_sales: Number(analytics.data?.returns || 0), margin: 0, cost: 0 },
  ];

  const downloadXlsx = async () => {
    try {
      await exportWorkbook("sales-report.xlsx", [{ name: "Sales", rows: exportRows() }]);
      toast.success("Sales report exported");
    } catch {
      toast.error("Unable to export XLSX");
    }
  };

  const downloadPdf = async () => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text("Sales Report", 14, 16);
      doc.setFontSize(10);
      doc.text(`Period: ${from} to ${to}`, 14, 24);
      rows.forEach((row, index) => {
        doc.text(`${index + 1}. ${String(row.dimension)} - Sales ${Number(row.gross_sales || 0).toFixed(2)} - Margin ${Number(row.margin || 0).toFixed(2)}`, 14, 34 + index * 7);
      });
      doc.save("sales-report.pdf");
      toast.success("Sales report exported");
    } catch {
      toast.error("Unable to export PDF");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Sales Reports" description="Drill down by customer, representative, branch, product or category." />
      <Card>
        <CardHeader><CardTitle>Filters</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="sales-report-from">From</Label>
            <Input id="sales-report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="sales-report-to">To</Label>
            <Input id="sales-report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="sales-report-dimension">Dimension</Label>
            <select id="sales-report-dimension" className="h-10 rounded-md border px-3 text-sm" value={dimension} onChange={(event) => setDimension(event.target.value)}>
              {["customer", "rep", "branch", "product", "category", "route"].map((value) => (
                <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>
              ))}
            </select>
          </div>
          <Button type="button" variant="outline" onClick={() => void downloadXlsx()}>Export XLSX</Button>
          <Button type="button" variant="outline" onClick={() => void downloadPdf()}>Export PDF</Button>
        </CardContent>
      </Card>
      {analytics.isError && <p role="alert" className="text-sm text-destructive">Unable to load sales analytics.</p>}
      <Card>
        <CardHeader><CardTitle>Sales analysis</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>{dimension}</TableHead><TableHead>Invoices</TableHead><TableHead>Gross sales</TableHead><TableHead>Cost</TableHead><TableHead>Margin</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${String(row.dimension)}-${index}`}>
                  <TableCell>{String(row.dimension)}</TableCell>
                  <TableCell>{String(row.invoice_count || 0)}</TableCell>
                  <TableCell>{Number(row.gross_sales || 0).toFixed(2)}</TableCell>
                  <TableCell>{Number(row.cost || 0).toFixed(2)}</TableCell>
                  <TableCell>{Number(row.margin || 0).toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Returns</CardTitle></CardHeader><CardContent>{Number(analytics.data?.returns || 0).toFixed(2)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Receipt methods</CardTitle></CardHeader><CardContent>{(analytics.data?.receipts ?? []).map((row) => `${String(row.method)}: ${Number(row.amount || 0).toFixed(2)}`).join(" | ") || "No receipts"}</CardContent></Card>
        <Card><CardHeader><CardTitle>eTIMS status</CardTitle></CardHeader><CardContent>{(analytics.data?.etims_status ?? []).map((row) => `${String(row.status)}: ${row.invoice_count}`).join(" | ") || "No invoices"}</CardContent></Card>
      </div>
    </div>
  );
}
