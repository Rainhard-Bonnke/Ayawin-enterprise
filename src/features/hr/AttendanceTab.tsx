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
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { v1Api } from "@/lib/api-v1";
import { useAction, useList } from "@/lib/queryHooks";
import { toast } from "sonner";

type AttendanceRow = Record<string, unknown>;

export function AttendanceTab({ attendance }: { attendance: AttendanceRow[] }) {
  const { token } = useAuth();
  const [shiftCode, setShiftCode] = useState("");
  const [shiftName, setShiftName] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [overtimeEmployee, setOvertimeEmployee] = useState("");
  const [overtimeDate, setOvertimeDate] = useState("");
  const [overtimeHours, setOvertimeHours] = useState("1");
  const [overtimeReason, setOvertimeReason] = useState("");
  const [rosterEmployee, setRosterEmployee] = useState("");
  const [rosterShift, setRosterShift] = useState("");
  const [rosterDate, setRosterDate] = useState("");
  const [timesheetEmployee, setTimesheetEmployee] = useState("");
  const [timesheetStart, setTimesheetStart] = useState("");
  const [timesheetEnd, setTimesheetEnd] = useState("");
  const [timesheetHours, setTimesheetHours] = useState("0");
  const shifts = useList(["hr", "shifts"], ({ signal }) => v1Api.hr.hrShifts(token!, signal), { enabled: Boolean(token) });
  const overtime = useList(["hr", "overtime"], ({ signal }) => v1Api.hr.hrOvertimeRequests(token!, signal), { enabled: Boolean(token) });
  const rosters = useList(["hr","rosters"], ({signal}) => v1Api.hr.hrRosters(token!, signal), {enabled:Boolean(token)});
  const timesheets = useList(["hr","timesheets"], ({signal}) => v1Api.hr.hrTimesheets(token!, signal), {enabled:Boolean(token)});
  const createShift = useAction({
    mutationFn: () => v1Api.hr.createHrShift(token!, {
      shift_code: shiftCode,
      name: shiftName,
      start_time: startTime,
      end_time: endTime,
    }),
  });
  const createOvertime = useAction({
    mutationFn: () => v1Api.hr.createHrOvertimeRequest(token!, {
      employee_id: overtimeEmployee,
      overtime_date: overtimeDate,
      hours: Number(overtimeHours),
      reason: overtimeReason,
    }),
  });
  const createRoster = useAction({ mutationFn: () => v1Api.hr.createHrRoster(token!, {
    employee_id: rosterEmployee,
    shift_id: rosterShift,
    roster_date: rosterDate,
  })});
  const createTimesheet = useAction({ mutationFn: () => v1Api.hr.createHrTimesheet(token!, {
    employee_id: timesheetEmployee,
    period_start: timesheetStart,
    period_end: timesheetEnd,
    hours_worked: Number(timesheetHours),
  })});

  const addShift = async () => {
    try {
      await createShift.mutateAsync();
      await shifts.refetch();
      setShiftCode("");
      setShiftName("");
      toast.success("Shift created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create shift");
    }
  };

  const addOvertime = async () => {
    try {
      await createOvertime.mutateAsync();
      await overtime.refetch();
      toast.success("Overtime request created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create overtime request");
    }
  };

  return (
    <TabsContent value="attendance" className="mt-4">
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div><Label htmlFor="shift-code">Shift code</Label><Input id="shift-code" value={shiftCode} onChange={(event) => setShiftCode(event.target.value)} /></div>
          <div><Label htmlFor="shift-name">Shift name</Label><Input id="shift-name" value={shiftName} onChange={(event) => setShiftName(event.target.value)} /></div>
          <div><Label htmlFor="shift-start">Start</Label><Input id="shift-start" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></div>
          <div><Label htmlFor="shift-end">End</Label><Input id="shift-end" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></div>
          <Button type="button" onClick={() => void addShift()} disabled={!token || createShift.isPending}>Create shift</Button>
          <div><Label htmlFor="overtime-employee">Overtime employee ID</Label><Input id="overtime-employee" value={overtimeEmployee} onChange={(event) => setOvertimeEmployee(event.target.value)} /></div>
          <div><Label htmlFor="overtime-date">Overtime date</Label><Input id="overtime-date" type="date" value={overtimeDate} onChange={(event) => setOvertimeDate(event.target.value)} /></div>
          <div><Label htmlFor="overtime-hours">Hours</Label><Input id="overtime-hours" type="number" min="0.25" step="0.25" value={overtimeHours} onChange={(event) => setOvertimeHours(event.target.value)} /></div>
          <div><Label htmlFor="overtime-reason">Reason</Label><Input id="overtime-reason" value={overtimeReason} onChange={(event) => setOvertimeReason(event.target.value)} /></div>
          <Button type="button" variant="outline" onClick={() => void addOvertime()} disabled={!token || createOvertime.isPending}>Create overtime</Button>
          <div><Label htmlFor="roster-employee">Roster employee ID</Label><Input id="roster-employee" value={rosterEmployee} onChange={(event)=>setRosterEmployee(event.target.value)} /></div>
          <div><Label htmlFor="roster-shift">Roster shift ID</Label><Input id="roster-shift" value={rosterShift} onChange={(event)=>setRosterShift(event.target.value)} /></div>
          <div><Label htmlFor="roster-date">Roster date</Label><Input id="roster-date" type="date" value={rosterDate} onChange={(event)=>setRosterDate(event.target.value)} /></div>
          <Button type="button" variant="outline" disabled={!token || createRoster.isPending} onClick={async()=>{try{await createRoster.mutateAsync();await rosters.refetch();toast.success("Roster saved")}catch(error){toast.error(error instanceof Error?error.message:"Unable to save roster")}}}>Save roster</Button>
          <div><Label htmlFor="timesheet-employee">Timesheet employee ID</Label><Input id="timesheet-employee" value={timesheetEmployee} onChange={(event)=>setTimesheetEmployee(event.target.value)} /></div>
          <div><Label htmlFor="timesheet-start">Period start</Label><Input id="timesheet-start" type="date" value={timesheetStart} onChange={(event)=>setTimesheetStart(event.target.value)} /></div>
          <div><Label htmlFor="timesheet-end">Period end</Label><Input id="timesheet-end" type="date" value={timesheetEnd} onChange={(event)=>setTimesheetEnd(event.target.value)} /></div>
          <div><Label htmlFor="timesheet-hours">Hours</Label><Input id="timesheet-hours" type="number" value={timesheetHours} onChange={(event)=>setTimesheetHours(event.target.value)} /></div>
          <Button type="button" variant="outline" disabled={!token || createTimesheet.isPending} onClick={async()=>{try{await createTimesheet.mutateAsync();await timesheets.refetch();toast.success("Timesheet submitted")}catch(error){toast.error(error instanceof Error?error.message:"Unable to save timesheet")}}}>Submit timesheet</Button>
        </CardContent>
      </Card>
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
