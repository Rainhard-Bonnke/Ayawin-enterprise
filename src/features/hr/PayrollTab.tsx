import { FileDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { KES } from "@/lib/format";
import { exportWorkbook } from "@/lib/excel";
import { trackEvent } from "@/lib/event-tracker";
import { v1Api } from "@/lib/api-v1";
import { toast } from "sonner";
import type { PayrollRemittance, PayrollRun, PayslipRow } from "@/lib/api-types";
import { useHrPayrollActions } from "./hooks/useHrPayrollActions";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAction, useList } from "@/lib/queryHooks";

type PayrollTabProps = {
  token: string | null;
  payrollRuns: PayrollRun[];
  selectedRun: PayrollRun | null;
  payrollMonth: string;
  setPayrollMonth: (month: string) => void;
  payslips: PayslipRow[];
  statutory: Record<string, number> | null;
  remittances: PayrollRemittance[];
  loadPayroll: (run?: PayrollRun) => Promise<void>;
};

export function PayrollTab({
  token,
  payrollRuns,
  selectedRun,
  payrollMonth,
  setPayrollMonth,
  payslips,
  statutory,
  remittances,
  loadPayroll,
}: PayrollTabProps) {
  const actions = useHrPayrollActions(token ?? "", selectedRun?.id);
  const [loanEmployee, setLoanEmployee] = useState("");
  const [loanType, setLoanType] = useState("loan");
  const [principal, setPrincipal] = useState("0");
  const [monthly, setMonthly] = useState("0");
  const loans = useList(["hr","payroll-loans"], ({signal}) => v1Api.hr.payrollLoans(token!, signal), {enabled:Boolean(token)});
  const createLoan = useAction({ mutationFn: () => v1Api.hr.createPayrollLoan(token!, {
    employee_id: loanEmployee,
    loan_type: loanType,
    principal_amount: Number(principal),
    monthly_deduction: Number(monthly),
  })});
  return (
    <TabsContent value="payroll" className="mt-4">
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div><Label htmlFor="loan-employee">Employee ID</Label><Input id="loan-employee" value={loanEmployee} onChange={(event)=>setLoanEmployee(event.target.value)} /></div>
          <div><Label htmlFor="loan-type">Loan type</Label><Input id="loan-type" value={loanType} onChange={(event)=>setLoanType(event.target.value)} /></div>
          <div><Label htmlFor="loan-principal">Principal</Label><Input id="loan-principal" type="number" value={principal} onChange={(event)=>setPrincipal(event.target.value)} /></div>
          <div><Label htmlFor="loan-monthly">Monthly deduction</Label><Input id="loan-monthly" type="number" value={monthly} onChange={(event)=>setMonthly(event.target.value)} /></div>
          <Button type="button" disabled={!token || createLoan.isPending} onClick={async()=>{try{await createLoan.mutateAsync();await loans.refetch();toast.success("Loan or deduction saved")}catch(error){toast.error(error instanceof Error?error.message:"Unable to save loan")}}}>Save loan/deduction</Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={selectedRun?.id || ""}
                onValueChange={(id) => {
                  const run = payrollRuns.find((row) => row.id === id);
                  if (run) void loadPayroll(run);
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Select payroll run" />
                </SelectTrigger>
                <SelectContent>
                  {payrollRuns.map((run) => (
                    <SelectItem key={run.id} value={run.id}>
                      {run.payroll_month} - {run.status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <input
                data-slot="form-control"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                aria-label="Payroll month"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (!token) return;
                  try {
                    const raw = await actions.createRun.mutateAsync(payrollMonth);
                    const created = {
                      id: String(raw.id),
                      payroll_month: String(raw.payroll_month || payrollMonth),
                      status: String(raw.status || "draft"),
                      employee_count: Number(raw.employee_count || 0),
                      total_gross: Number(raw.total_gross || 0),
                      total_net: Number(raw.total_net || 0),
                    } satisfies PayrollRun;
                    toast.success("Payroll run created");
                    await loadPayroll(created);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Unable to run payroll");
                  }
                }}
              >
                Run payroll
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={!selectedRun || payslips.length === 0}
              onClick={() => {
                void trackEvent({
                  action: "payslip_export_requested",
                  entityType: "payroll",
                  entityId: selectedRun?.id || "",
                  details: { employees: payslips.length },
                  scenario: "hr",
                  context: { payrollMonth: selectedRun?.payroll_month },
                });
                exportWorkbook(`ayawin-payslips-${selectedRun?.payroll_month || "run"}.xlsx`, [
                  {
                    name: "Payslips",
                    rows: payslips.map((slip) => ({
                      Employee:
                        `${slip.first_name || ""} ${slip.last_name || ""}`.trim() ||
                        slip.employee_code ||
                        "Employee",
                      Gross: slip.gross_pay,
                      PAYE: slip.paye,
                      SHIF: slip.shif,
                      "NSSF Tier I": slip.nssf_tier1 || 0,
                      "NSSF Tier II": slip.nssf_tier2 || 0,
                      "NSSF Employer": slip.nssf_employer || 0,
                      "Housing Levy": slip.housing_levy,
                      "Employer Housing Levy": slip.housing_levy_employer || 0,
                      "Net Pay": slip.net_pay,
                    })),
                  },
                ]);
              }}
            >
              <FileDown className="mr-2 h-3.5 w-3.5" />
              Generate Payslips (XLSX)
            </Button>
            {selectedRun?.status === "calculated" && selectedRun && (
              <Link
                to="/platform/approvals"
                className="inline-flex items-center rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent"
              >
                Review payroll approval in inbox
              </Link>
            )}
            {selectedRun?.status === "approved" && selectedRun && (
              <Button
                size="sm"
                onClick={async () => {
                  if (!token) return;
                  try {
                    await actions.lockRun.mutateAsync(undefined);
                    toast.success("Payroll run locked");
                    await loadPayroll(selectedRun);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Unable to lock payroll");
                  }
                }}
              >
                Lock run
              </Button>
            )}
            {selectedRun?.status === "locked" && selectedRun && (
              <Button
                size="sm"
                onClick={async () => {
                  if (!token) return;
                  try {
                    await actions.postRun.mutateAsync(undefined);
                    toast.success("Payroll posted to General Ledger");
                    await loadPayroll(selectedRun);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Unable to post payroll");
                  }
                }}
              >
                Post to GL
              </Button>
            )}
            {selectedRun?.status === "posted" && selectedRun && (
              <Button
                size="sm"
                onClick={async () => {
                  if (!token) return;
                  try {
                    await actions.releaseRun.mutateAsync(undefined);
                    toast.success("Payroll released for payment");
                    await loadPayroll(selectedRun);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Unable to release payroll");
                  }
                }}
              >
                Release pay
              </Button>
            )}
            {selectedRun?.status === "released" && selectedRun && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (!token) return;
                  try {
                    const blob = await v1Api.hr.payrollPaymentFile(token, selectedRun.id);
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `${selectedRun.payroll_month}-bank-payments.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                  } catch (err) {
                    toast.error(
                      err instanceof Error ? err.message : "Unable to export bank payment file",
                    );
                  }
                }}
              >
                <FileDown className="mr-2 h-3.5 w-3.5" />
                Bank payment file
              </Button>
            )}
          </div>
          <div className="mb-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
            Verify any payroll run that deviates from the last three months before posting.
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Employees", statutory?.employees || 0],
              ["PAYE", statutory?.total_paye || 0],
              ["SHIF", statutory?.total_shif || 0],
              ["Employee NSSF", statutory?.total_nssf_employee || 0],
              ["Employer NSSF", statutory?.total_nssf_employer || 0],
              ["Employee housing levy", statutory?.total_housing_employee || 0],
              ["Employer housing levy", statutory?.total_housing_employer || 0],
              ["Total employer cost", statutory?.total_employer_cost || 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-md border border-border p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-1 font-semibold">
                  {label === "Employees" ? value : KES(Number(value))}
                </div>
              </div>
            ))}
          </div>
          <div className="mb-4 rounded-xl border border-border p-3">
            <div className="mb-3 text-sm font-semibold">Statutory remittance register</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agency</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment evidence</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {remittances.map((remittance) => (
                  <TableRow key={remittance.id}>
                    <TableCell className="font-medium">{remittance.agency_name}</TableCell>
                    <TableCell className="text-right">{KES(remittance.amount_due)}</TableCell>
                    <TableCell className="text-right">{KES(remittance.amount_paid)}</TableCell>
                    <TableCell className="text-right">
                      {KES(remittance.outstanding_amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={remittance.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {remittance.posted_payment_count} posted payment
                      {remittance.posted_payment_count === 1 ? "" : "s"}
                    </TableCell>
                  </TableRow>
                ))}
                {!remittances.length && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-6 text-center text-sm text-muted-foreground"
                    >
                      No statutory remittance obligations are attached to this payroll run yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">PAYE</TableHead>
                <TableHead className="text-right">NSSF</TableHead>
                <TableHead className="text-right">SHIF</TableHead>
                <TableHead className="text-right">Housing Levy</TableHead>
                <TableHead className="text-right">Net Pay</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payslips.length ? (
                payslips.map((slip) => {
                  const employeeName =
                    `${slip.first_name || ""} ${slip.last_name || ""}`.trim() ||
                    slip.employee_code ||
                    "Employee";
                  return (
                    <TableRow key={slip.id}>
                      <TableCell className="font-medium">{employeeName}</TableCell>
                      <TableCell className="text-right">{KES(slip.gross_pay)}</TableCell>
                      <TableCell className="text-right text-xs">{KES(slip.paye)}</TableCell>
                      <TableCell className="text-right text-xs">{KES(slip.nssf)}</TableCell>
                      <TableCell className="text-right text-xs">
                        {KES(slip.shif || slip.nhif)}
                      </TableCell>
                      <TableCell className="text-right text-xs">{KES(slip.housing_levy)}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {KES(slip.net_pay)}
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    {selectedRun
                      ? "No payslips are attached to this payroll run."
                      : "No payroll run exists yet. Choose a month and run payroll to create one."}
                  </TableCell>
                </TableRow>
              )}{" "}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </TabsContent>
  );
}
