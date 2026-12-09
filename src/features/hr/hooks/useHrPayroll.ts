import { useDocument, useList, EMPTY_ARRAY } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { v1Api } from "@/lib/api-v1";
import type { PayrollRun, PayrollRemittance, PayslipRow } from "@/lib/api-types";

export function mapPayrollRuns(rows: Record<string, unknown>[]): PayrollRun[] {
  return rows.map((row) => ({
    id: String(row.id),
    payroll_month: String(row.payroll_month || ""),
    status: String(row.status || "draft"),
    employee_count: Number(row.employee_count || 0),
    total_gross: Number(row.total_gross || 0),
    total_net: Number(row.total_net || 0),
  }));
}

export function useHrPayroll(token: string | null, selectedRun: PayrollRun | null, enabled: boolean) {
  const runsQuery = useList(
    queryKeys.hr.payrollRuns(),
    async ({ signal }) => mapPayrollRuns(await v1Api.hr.payrollRuns(token!, signal)),
    { enabled: Boolean(token) && enabled },
  );
  const detailQuery = useDocument(
    queryKeys.hr.payrollDetail(selectedRun?.id ?? "none"),
    async ({ signal }) => {
      const runId = selectedRun!.id;
      const [slipRows, statutory, remittanceRows] = await Promise.all([
        v1Api.hr.payslips(token!, runId, signal),
        v1Api.hr.statutoryReport(token!, runId, signal),
        v1Api.hr.statutoryRemittances(token!, runId, signal),
      ]);
      const payslips = slipRows.map((row) => ({
        id: String(row.id),
        employee_code: row.employee_code ? String(row.employee_code) : undefined,
        first_name: row.first_name ? String(row.first_name) : undefined,
        last_name: row.last_name ? String(row.last_name) : undefined,
        gross_pay: Number(row.gross_pay || 0),
        paye: Number(row.paye || 0),
        shif: Number(row.shif || 0),
        nhif: Number(row.nhif || 0),
        nssf: Number(row.nssf || 0),
        nssf_tier1: Number(row.nssf_tier1 || 0),
        nssf_tier2: Number(row.nssf_tier2 || 0),
        nssf_employer: Number(row.nssf_employer || 0),
        housing_levy: Number(row.housing_levy || 0),
        housing_levy_employer: Number(row.housing_levy_employer || 0),
        taxable_income: Number(row.taxable_income || 0),
        personal_relief: Number(row.personal_relief || 0),
        insurance_relief: Number(row.insurance_relief || 0),
        employer_cost: Number(row.employer_cost || 0),
        net_pay: Number(row.net_pay || 0),
      })) as PayslipRow[];
      const remittances = remittanceRows.map((row) => ({
        id: String(row.id),
        agency_code: String(row.agency_code || ""),
        agency_name: String(row.agency_name || row.agency_code || ""),
        amount_due: Number(row.amount_due || 0),
        amount_paid: Number(row.amount_paid || 0),
        outstanding_amount: Number(row.outstanding_amount || 0),
        due_date: row.due_date ? String(row.due_date).slice(0, 10) : null,
        status: String(row.status || "due"),
        payroll_month: String(row.payroll_month || "").slice(0, 10),
        posted_payment_count: Number(row.posted_payment_count || 0),
      })) as PayrollRemittance[];
      return { payslips, statutory, remittances };
    },
    { enabled: Boolean(token && selectedRun?.id) },
  );
  return {
    runsQuery,
    detailQuery,
    payrollRuns: runsQuery.data ?? EMPTY_ARRAY,
    payslips: detailQuery.data?.payslips ?? [],
    statutory: detailQuery.data?.statutory ?? null,
    remittances: detailQuery.data?.remittances ?? [],
  };
}
