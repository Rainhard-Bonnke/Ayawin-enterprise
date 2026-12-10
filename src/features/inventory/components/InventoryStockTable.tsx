import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BackendInventoryItem } from "@/lib/api-types";
import { KES, fmtDate } from "@/lib/format";

type InventoryStockTableProps = {
  rows: BackendInventoryItem[];
  loading?: boolean;
  error?: boolean;
};

export function InventoryStockTable({ rows, loading = false, error = false }: InventoryStockTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>SKU</TableHead>
          <TableHead>Product</TableHead>
          <TableHead>Category</TableHead>
          <TableHead>Pack</TableHead>
          <TableHead>Warehouse</TableHead>
          <TableHead className="text-right">Cost</TableHead>
          <TableHead className="text-right">Retail</TableHead>
          <TableHead className="text-right">On hand</TableHead>
          <TableHead className="text-right">Reserved</TableHead>
          <TableHead className="text-right">Available</TableHead>
          <TableHead>Expiry</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <TableRow>
            <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
              Loading inventory...
            </TableCell>
          </TableRow>
        ) : (
          rows.map((item) => {
            const low =
              Number(item.min_stock || 0) > 0 &&
              Number(item.available_quantity ?? item.stock ?? 0) <= Number(item.min_stock || 0);
            return (
              <TableRow key={`${item.item_id}-${item.warehouse_id}`}>
                <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                <TableCell>
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.brand || "-"} | {Number(item.abv || 0)}% ABV
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{item.category}</Badge>
                </TableCell>
                <TableCell className="text-xs">{item.pack_size || "-"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{item.warehouse}</TableCell>
                <TableCell className="text-right">{KES(Number(item.cost_price || 0))}</TableCell>
                <TableCell className="text-right">
                  {KES(Number(item.retail_price || 0))}
                </TableCell>
                <TableCell className="text-right">
                  <span className={low ? "font-bold text-destructive" : "font-medium"}>
                    {Number(item.stock || 0)}
                  </span>
                </TableCell>
                <TableCell className="text-right">{Number(item.reserved_quantity || 0)}</TableCell>
                <TableCell className="text-right">
                  <span className={low ? "font-bold text-destructive" : "font-medium"}>
                    {Number(item.available_quantity ?? item.stock ?? 0)}
                  </span>
                  {low && <AlertTriangle className="ml-1 inline h-3 w-3 text-destructive" />}
                  <div className="text-xs text-muted-foreground">
                    reorder at {Number(item.min_stock || 0)}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {item.expiry_date ? fmtDate(item.expiry_date) : "-"}
                </TableCell>
              </TableRow>
            );
          })
        )}
        {!loading && rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
              {error ? "Inventory data could not be loaded." : "No stock items match your filters."}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
