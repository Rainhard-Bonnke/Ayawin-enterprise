import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ListPagination } from "@/components/ListPagination";
import { StatusBadge } from "@/components/StatusBadge";
import type { BackendPurchaseOrder } from "@/lib/api-types";
import { fmtDate, KES } from "@/lib/format";

export type ProcurementOrderRow = BackendPurchaseOrder;

export function PurchaseOrdersTable({
  orders,
  loading,
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onApprove,
  onReceive,
  query,
  onQueryChange,
  status,
  onStatusChange,
  sort,
  onSortChange,
}: {
  orders: ProcurementOrderRow[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onApprove: (order: ProcurementOrderRow) => void;
  onReceive: (order: ProcurementOrderRow) => void;
  query: string;
  onQueryChange: (query: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
  sort: string;
  onSortChange: (sort: string) => void;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBar
            value={query}
            onChange={onQueryChange}
            placeholder="Search PO or supplier..."
          />
          <Select value={status} onValueChange={onStatusChange}>
            <SelectTrigger className="w-44" aria-label="Filter purchase orders by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {["Draft", "Approved", "Sent", "Received", "Invoiced"].map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger className="w-40" aria-label="Sort purchase orders">
              <ArrowUpDown className="mr-2 h-4 w-4" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Sort by date</SelectItem>
              <SelectItem value="total">Highest total</SelectItem>
              <SelectItem value="status">Sort by status</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Table className="mt-4">
          <TableHeader>
            <TableRow>
              <TableHead>PO #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Warehouse</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  Loading purchase orders...
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-mono text-xs">{order.id}</TableCell>
                  <TableCell>{fmtDate(order.date)}</TableCell>
                  <TableCell className="font-medium">{order.supplier}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {order.warehouse ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">{order.items}</TableCell>
                  <TableCell className="text-right font-semibold">{KES(order.total)}</TableCell>
                  <TableCell>
                    <StatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <ConfirmActionDialog
                        title="Approve purchase order?"
                        description="Moves the PO to Approved for sending to the supplier."
                        confirmLabel="Approve"
                        onConfirm={() => onApprove(order)}
                      >
                        <Button variant="ghost" size="sm" disabled={order.status !== "Draft"}>
                          Approve
                        </Button>
                      </ConfirmActionDialog>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={
                          !order.internal_id || !["Sent", "Approved"].includes(order.status)
                        }
                        onClick={() => onReceive(order)}
                      >
                        Receive
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
            {!loading && orders.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  No purchase orders match your filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <ListPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={onPageChange}
        />
      </CardContent>
    </Card>
  );
}
import { ArrowUpDown } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
