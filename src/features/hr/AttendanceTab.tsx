import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";

type AttendanceRow = Record<string, unknown>;

export function AttendanceTab({ attendance }: { attendance: AttendanceRow[] }) {
  return (
    <TabsContent value="attendance" className="mt-4">
      <Card>
        <CardContent className="p-4">
          <div className="mb-3 text-sm text-muted-foreground">
            Attendance records from the time and attendance register.
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Clock In</TableHead>
                <TableHead>Clock Out</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendance.map((row) => (
                <TableRow key={String(row.id)}>
                  <TableCell className="font-medium">
                    {`${row.first_name || ""} ${row.last_name || ""}`.trim() || "-"}
                  </TableCell>
                  <TableCell>{String(row.department || "-")}</TableCell>
                  <TableCell>{row.check_in ? String(row.check_in).slice(0, 5) : "-"}</TableCell>
                  <TableCell>{row.check_out ? String(row.check_out).slice(0, 5) : "-"}</TableCell>
                  <TableCell>
                    <StatusBadge status={String(row.status || "unknown")} />
                  </TableCell>
                </TableRow>
              ))}
              {attendance.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No attendance records have been imported yet.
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
