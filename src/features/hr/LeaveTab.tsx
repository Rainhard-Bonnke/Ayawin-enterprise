import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";

type LeaveRow = Record<string, unknown>;

export function LeaveTab({ leaveRows }: { leaveRows: LeaveRow[] }) {
  return (
    <TabsContent value="leave" className="mt-4">
      <Card>
        <CardContent className="p-4">
          <div className="mb-3 text-xs text-muted-foreground print:hidden">
            Review the live leave register and approval status for each employee.
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Days</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaveRows.length ? (
                leaveRows.map((row) => (
                  <TableRow key={String(row.id)}>
                    <TableCell className="font-medium">
                      {`${String(row.first_name || "")} ${String(row.last_name || "")}`.trim() ||
                        "Employee"}
                    </TableCell>
                    <TableCell>{String(row.leave_type_name || "Leave")}</TableCell>
                    <TableCell>{String(row.start_date || "-").slice(0, 10)}</TableCell>
                    <TableCell>{String(row.end_date || "-").slice(0, 10)}</TableCell>
                    <TableCell>{Number(row.days_requested || 0)}</TableCell>
                    <TableCell>
                      <StatusBadge status={String(row.status || "pending")} />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No leave requests are present in the register yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
