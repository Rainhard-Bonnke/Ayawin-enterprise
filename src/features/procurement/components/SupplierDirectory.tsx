import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { Badge } from "@/components/ui/badge";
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
import type { BackendSupplier } from "@/lib/api-types";
import { KES } from "@/lib/format";
import { supplierScoreFromBalances } from "@/lib/smartSignals";

export function SupplierDirectory({
  suppliers,
  loading,
  onCreate,
  onEdit,
  onDelete,
}: {
  suppliers: BackendSupplier[];
  loading: boolean;
  onCreate: () => void;
  onEdit: (supplier: BackendSupplier) => void;
  onDelete: (supplier: BackendSupplier) => void;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            Supplier directory is searchable by the same keyword bar above and sorted
            alphabetically for quick lookup.
          </div>
          <Button
            variant="outline"
            className="!text-[#765000] dark:!text-[#f0c36b]"
            onClick={onCreate}
          >
            <Plus className="mr-2 h-4 w-4" />
            New Supplier
          </Button>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier</TableHead>
              <TableHead>KRA PIN</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Terms</TableHead>
              <TableHead className="text-right">Credit Limit</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Score</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  Loading suppliers...
                </TableCell>
              </TableRow>
            ) : (
              suppliers.map((supplier) => {
                const score = supplierScoreFromBalances(
                  Number(supplier.balance || 0),
                  Number(supplier.credit_limit || 0),
                );
                return (
                  <TableRow key={supplier.id}>
                    <TableCell className="font-medium">{supplier.name}</TableCell>
                    <TableCell className="font-mono text-xs">{supplier.kra_pin}</TableCell>
                    <TableCell className="text-xs">
                      {supplier.email || supplier.contact || "-"}
                      <br />
                      <span className="text-muted-foreground">{supplier.phone || "-"}</span>
                    </TableCell>
                    <TableCell>{supplier.payment_terms || "-"}</TableCell>
                    <TableCell className="text-right">
                      {KES(Number(supplier.credit_limit || 0))}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {KES(Number(supplier.balance || 0))}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{score.score}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => onEdit(supplier)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Button>
                        <ConfirmActionDialog
                          title="Delete supplier?"
                          description="This permanently removes the supplier record."
                          confirmLabel="Delete"
                          onConfirm={() => onDelete(supplier)}
                        >
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </Button>
                        </ConfirmActionDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
            {!loading && suppliers.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">
                  No suppliers match your filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
