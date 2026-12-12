import { ArrowUpDown, Download } from "lucide-react";
import { ListPagination } from "@/components/ListPagination";
import { SearchBar } from "@/components/SearchBar";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BackendSalesOrder } from "@/lib/api-types";
import { KES, fmtDate } from "@/lib/format";

type SalesOrdersRegisterProps = {
  rows: BackendSalesOrder[];
  pageRows: BackendSalesOrder[];
  query: string;
  status: string;
  sort: string;
  loading: boolean;
  canApproveOrder: boolean;
  canPostDelivery?: boolean;
  canCreateInvoice?: boolean;
  processingOrderId?: string | null;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onQueryChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onSortChange: (value: string) => void;
  onExport: () => void;
  onPageChange: (value: number) => void;
  onSelect: (order: BackendSalesOrder) => void;
  onProcess: (order: BackendSalesOrder) => void;
  onCancel: (order: BackendSalesOrder) => void;
  onAmend?: (order: BackendSalesOrder) => void;
};

export function SalesOrdersRegister({
  rows, pageRows, query, status, sort, loading, canApproveOrder, canPostDelivery = false,
  canCreateInvoice = false, processingOrderId, page, totalPages, totalItems, pageSize,
  onQueryChange, onStatusChange, onSortChange, onExport, onPageChange, onSelect, onProcess, onCancel, onAmend,
}: SalesOrdersRegisterProps) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBar value={query} onChange={onQueryChange} placeholder="Search by order # or customer..." />
        <Select value={status} onValueChange={onStatusChange}>
          <SelectTrigger className="w-44" aria-label="Filter sales orders by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {["Draft", "Confirmed", "Dispatched", "Delivered", "Invoiced"].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={onSortChange}>
          <SelectTrigger className="w-40" aria-label="Sort sales orders"><ArrowUpDown className="mr-2 h-4 w-4" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Sort by date</SelectItem><SelectItem value="total">Highest total</SelectItem><SelectItem value="status">Sort by status</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" className="ml-auto" onClick={onExport}><Download className="mr-2 h-3.5 w-3.5" />XLSX</Button>
      </div>
      <Table>
        <TableHeader><TableRow>
          <TableHead>Order #</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Sales Rep</TableHead>
          <TableHead className="text-right">Items</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {loading ? <TableRow><TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">Loading sales orders…</TableCell></TableRow> : pageRows.length ? pageRows.map((order) => (
            <TableRow key={order.id} className="cursor-pointer hover:bg-muted/40" onClick={() => onSelect(order)}>
              <TableCell className="font-mono text-xs">{order.id}</TableCell><TableCell>{fmtDate(order.date)}</TableCell>
              <TableCell className="font-medium">{order.customer}</TableCell><TableCell className="text-muted-foreground">{order.rep}</TableCell>
              <TableCell className="text-right">{order.items}</TableCell><TableCell className="text-right font-semibold">{KES(order.total)}</TableCell>
              <TableCell><StatusBadge status={order.status} /></TableCell>
              <TableCell className="text-right"><div className="flex justify-end gap-2">
                {(((order.status === "Draft" && canApproveOrder) || ((order.status === "Confirmed" || order.status === "Partial") && canPostDelivery) || (order.status === "Delivered" && canCreateInvoice)) && order.internal_id) && <Button size="sm" variant="secondary" disabled={processingOrderId === order.id} onClick={(event) => { event.stopPropagation(); onProcess(order); }}>{processingOrderId === order.id ? "Working…" : order.status === "Draft" ? "Confirm order" : order.status === "Delivered" ? "Create invoice" : "Prepare pick list"}</Button>}
                {["Draft", "Confirmed", "Partial"].includes(order.status) && order.internal_id && <Button size="sm" variant="ghost" disabled={processingOrderId === order.id} onClick={(event) => { event.stopPropagation(); onCancel(order); }}>Cancel</Button>}
                {["Draft", "Confirmed", "Partial"].includes(order.status) && order.internal_id && onAmend && (
                  <Button size="sm" variant="ghost" disabled={processingOrderId === order.id}
                    onClick={(event) => { event.stopPropagation(); onAmend(order); }}>Amend</Button>
                )}
              </div></TableCell>
            </TableRow>
          )) : <TableRow><TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">No orders yet. Create a sales order to see it here.</TableCell></TableRow>}
        </TableBody>
      </Table>
      <ListPagination page={page} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={onPageChange} />
    </>
  );
}
