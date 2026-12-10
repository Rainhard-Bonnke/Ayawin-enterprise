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
import type { FleetStocktake } from "@/lib/api-v1";

type StocktakeSessionsRegisterProps = {
  counts: FleetStocktake[];
  loading: boolean;
  saving: boolean;
  canCount: boolean;
  canApprove: boolean;
  onOpen: (count: FleetStocktake) => void;
  onRecount: (count: FleetStocktake) => void;
};

function statusVariant(status: FleetStocktake["status"]) {
  return status === "posted"
    ? "default"
    : status === "submitted" || status === "recount_required"
      ? "destructive"
      : "outline";
}

export function StocktakeSessionsRegister({
  counts,
  loading,
  saving,
  canCount,
  canApprove,
  onOpen,
  onRecount,
}: StocktakeSessionsRegisterProps) {
  return (
    <Card className="xl:col-span-2">
      <CardContent className="p-5">
        <div className="mb-4">
          <h2 className="font-semibold">Physical count sessions</h2>
          <p className="text-sm text-muted-foreground">
            Blind entry protects the count. The expected balance and variance are revealed to
            reviewers after submission.
          </p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Count</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Variance lines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {counts.map((count) => (
              <TableRow key={count.id}>
                <TableCell className="font-mono text-xs">{count.count_no}</TableCell>
                <TableCell>{count.location_name}</TableCell>
                <TableCell>{new Date(count.created_at).toLocaleString()}</TableCell>
                <TableCell>{count.line_count || 0}</TableCell>
                <TableCell>
                  {count.status === "counting"
                    ? "Hidden until submitted"
                    : (count.variance_count ?? 0)}
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariant(count.status)}>
                    {count.status.replaceAll("_", " ")}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {count.status === "counting" && canCount && (
                    <Button size="sm" variant="outline" onClick={() => onOpen(count)}>
                      Enter count
                    </Button>
                  )}
                  {count.status === "submitted" && canApprove && (
                    <Button size="sm" onClick={() => onOpen(count)}>
                      Review
                    </Button>
                  )}
                  {count.status === "recount_required" &&
                    (canCount ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => onRecount(count)}
                      >
                        Start recount
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Recount required</span>
                    ))}
                </TableCell>
              </TableRow>
            ))}
            {loading && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  Loading stock counts…
                </TableCell>
              </TableRow>
            )}
            {!loading && counts.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No stock counts yet. Start a count for a warehouse or a driver vehicle.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
