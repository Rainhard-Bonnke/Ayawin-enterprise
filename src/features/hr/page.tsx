import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { KES } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus } from "lucide-react";
import { QuietNote } from "@/components/QuietNote";
import { exportWorkbook } from "@/lib/excel";
import { trackEvent } from "@/lib/event-tracker";
import { useEffect, useState } from "react";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useUrlSearchParam, useValidatedUrlSearchParam } from "@/lib/urlSearchState";
import { useAuth } from "@/lib/auth";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { type BackendEmployee, type PayrollRun } from "@/lib/api-types";
import { v1Api } from "@/lib/api-v1";
import { toast } from "sonner";
import { PhaseGWorkflows } from "@/features/hr/PhaseGWorkflows";
import { PayrollTab } from "@/features/hr/PayrollTab";
import { AttendanceTab } from "@/features/hr/AttendanceTab";
import { EmployeeRegisterTab } from "@/features/hr/components/EmployeeRegisterTab";
import { LeaveTab } from "@/features/hr/LeaveTab";
import { RecruitmentTab } from "@/features/hr/RecruitmentTab";
import { EmployeeOnboardingDialog } from "@/features/hr/components/EmployeeOnboardingDialog";
import { EmployeeLifecycleDialog } from "@/features/hr/components/EmployeeLifecycleDialog";
import { EmployeeAccountLinkDialog } from "@/features/hr/components/EmployeeAccountLinkDialog";
import { useEmployeeLifecycle } from "@/features/hr/hooks/useEmployeeLifecycle";
import { useEmployeeOnboarding } from "@/features/hr/hooks/useEmployeeOnboarding";
import { useHrPayroll } from "@/features/hr/hooks/useHrPayroll";
import { useLinkEmployeeAccount } from "@/features/hr/hooks/useLinkEmployeeAccount";
import { OrganisationStructureTab } from "./OrganisationStructureTab";
import { P6HrCompletionTabs } from "./P6HrCompletionTabs";
type LifecycleEmployee = { id: string; name: string };
const HR_TAB_VALUES = [
  "employees",
  "attendance",
  "payroll",
  "recruitment",
  "leave",
  "organisation",
  "controls",
  "performance",
  "training",
  "discipline",
  "benefits",
  "reports",
] as const;
function localDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function HRPage() {
  const { token, user } = useAuth();
  const linkEmployeeAction = useLinkEmployeeAccount(token, user?.id);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [payrollMonth, setPayrollMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tab, setTab] = useValidatedUrlSearchParam("tab", HR_TAB_VALUES, "employees");
  const [q, setQ] = useUrlSearchParam("q", "");
  const [department, setDepartment] = useUrlSearchParam("department", "all");
  const [sort, setSort] = useUrlSearchParam("sort", "name");
  const [pageValue, setPageValue] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageValue) || 1);
  const setPage = (next: number) => setPageValue(String(Math.max(1, next)));
  const [linkingEmployee, setLinkingEmployee] = useState<LifecycleEmployee | null>(null);
  const [linkEmail, setLinkEmail] = useState("");
  const [linkSaving, setLinkSaving] = useState(false);
  const pageSize = 5;
  const canRequestLifecycle = user?.role === "Admin" || user?.permissions?.includes("hr.create");
  const canApproveLifecycle = user?.role === "Admin" || user?.permissions?.includes("hr.approve");
  const employeesQuery = useList(
    queryKeys.hr.employees(user?.id),
    async ({ signal }) =>
      (await v1Api.hr.employees(token!, signal)).map((row): BackendEmployee => ({
        id: String(row.id),
        name: String(row.full_name || `${row.first_name || ""} ${row.last_name || ""}`.trim()),
        email: row.email ? String(row.email) : null,
        user_id: row.user_id ? String(row.user_id) : null,
        department: String(row.department_name || row.department || "—"),
        role: String(row.job_title || row.position || "—"),
        salary: Number(row.basic_salary || row.gross_salary || 0),
        status: String(row.status || "active").toLowerCase() === "active" ? "Active" : "Inactive",
      })),
    { enabled: Boolean(token) },
  );
  const apiEmployees = employeesQuery.data ?? [];
  const lifecycle = useEmployeeLifecycle({
    token,
    localDateInputValue,
    refreshEmployees: async () => {
      await employeesQuery.refetch();
    },
  });
  const {
    lifecycleEmployee,
    setLifecycleEmployee,
    lifecycleEvents,
    branches,
    lifecycleLoading,
    lifecycleSaving,
    lifecycleType,
    setLifecycleType,
    lifecycleEffectiveDate,
    setLifecycleEffectiveDate,
    lifecycleForm,
    setLifecycleForm,
    lifecycleDecisionNote,
    setLifecycleDecisionNote,
    openLifecycle,
    submitLifecycleRequest,
    decideLifecycle,
    applyLifecycle,
  } = lifecycle;
  const onboarding = useEmployeeOnboarding(token);
  const {
    onboardingEmployee,
    setOnboardingEmployee,
    onboardingChecklist,
    setOnboardingChecklist,
    onboardingDocuments,
    onboardingSaving,
    documentDraft,
    setDocumentDraft,
    documentSaving,
    openOnboarding,
    saveOnboardingChecklist,
    submitEmployeeDocument,
  } = onboarding;
  const attendanceQuery = useList(
    queryKeys.hr.attendance(user?.id),
    ({ signal }) => v1Api.hr.attendance(token!, undefined, undefined, signal),
    { enabled: Boolean(token) && tab === "attendance" },
  );
  const attendance = attendanceQuery.data ?? [];
  const payroll = useHrPayroll(token, selectedRun, tab === "payroll");
  const { payrollRuns, payslips, statutory, remittances } = payroll;
  const recruitmentQuery = useList(
    queryKeys.hr.recruitmentOverview(),
    async ({ signal }) => {
      const [requisitions, vacancies, candidates] = await Promise.all([
        v1Api.hr.recruitmentRequisitions(token!, signal),
        v1Api.hr.recruitmentVacancies(token!, signal),
        v1Api.hr.recruitmentCandidates(token!, signal),
      ]);
      return { requisitions, vacancies, candidates };
    },
    { enabled: Boolean(token) && tab === "recruitment" },
  );
  const recruitmentData = recruitmentQuery.data ?? {
    requisitions: [],
    vacancies: [],
    candidates: [],
  };
  const leaveApplicationsQuery = useList(
    queryKeys.hr.leaveApplications(),
    ({ signal }) => v1Api.hr.leaveApplications(token!, signal),
    { enabled: Boolean(token) && tab === "leave" },
  );
  const leaveRows = leaveApplicationsQuery.data ?? [];
  useEffect(() => {
    if (tab === "payroll" && !selectedRun && payrollRuns.length) setSelectedRun(payrollRuns[0]);
  }, [tab, selectedRun, payrollRuns]);

  const openAccountLink = (employee: BackendEmployee) => {
    setLinkingEmployee({ id: employee.id, name: employee.name });
    setLinkEmail(employee.email || "");
  };

  const linkEmployeeAccount = async () => {
    if (!token || !linkingEmployee) return;
    setLinkSaving(true);
    try {
      await linkEmployeeAction.mutateAsync({ employeeId: linkingEmployee.id, email: linkEmail });
      setLinkingEmployee(null);
      toast.success("Employee self-service account linked");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to link account");
    } finally {
      setLinkSaving(false);
    }
  };

  const loadPayroll = async (run?: PayrollRun) => {
    if (!token) return;
    const refreshed = await payroll.runsQuery.refetch();
    const active = run
      ? refreshed.data?.find((row) => row.id === run.id) || run
      : refreshed.data?.[0] || null;
    setSelectedRun(active);
    if (active && active.id === selectedRun?.id) await payroll.detailQuery.refetch();
  };

  const sourceEmployees = (apiEmployees ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    email: e.email,
    user_id: e.user_id,
    department: e.department,
    role: e.role,
    salary: e.salary,
    status: e.status,
  }));

  const employeeRows = sourceEmployees
    .filter(
      (e) =>
        (department === "all" || e.department === department) &&
        (e.name.toLowerCase().includes(q.toLowerCase()) ||
          e.role.toLowerCase().includes(q.toLowerCase())),
    )
    .sort((a, b) => {
      if (sort === "salary") return b.salary - a.salary;
      if (sort === "department") return a.department.localeCompare(b.department);
      return a.name.localeCompare(b.name);
    });
  const totalPages = Math.max(1, Math.ceil(employeeRows.length / pageSize));
  const paged = employeeRows.slice((page - 1) * pageSize, page * pageSize);
  const exportHR = () => {
    void trackEvent({
      action: "hr_export_xlsx",
      entityType: "report",
      entityId: "hr",
      details: { employees: employeeRows.length },
      scenario: "hr",
      context: { q, department, sort, employees: employeeRows.length },
    });
    exportWorkbook("ayawin-stock-solution-hr.xlsx", [
      {
        name: "Employees",
        rows: employeeRows.map((e) => ({
          ID: e.id,
          Name: e.name,
          Department: e.department,
          Role: e.role,
          "Gross Salary": e.salary,
          Status: e.status,
        })),
      },
    ]);
  };

  return (
    <div>
      <PageHeader
        title="Human Resources"
        description="Employees, attendance, leave and Kenya statutory payroll."
        actions={
          <Button onClick={exportHR}>
            <Plus className="mr-2 h-4 w-4" />
            Export XLSX
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "Employees", v: String(sourceEmployees.length) },
          { l: "On Leave", v: String(sourceEmployees.filter((e) => e.status !== "Active").length) },
          { l: "Payroll Total", v: KES(sourceEmployees.reduce((sum, e) => sum + e.salary, 0)) },
          {
            l: "Active Contracts",
            v: String(sourceEmployees.filter((e) => e.status === "Active").length),
          },
        ].map((k) => (
          <Card key={k.l}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.l}</div>
              <div className="mt-1 text-2xl font-bold">{k.v}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <QuietNote
        scenario="hr"
        contextKey={`${q}-${department}-${sort}`}
        context={{ q, department, sort, employees: employeeRows }}
        className="mb-4"
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="employees">Employees</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="payroll">Payroll</TabsTrigger>
          <TabsTrigger value="recruitment">Recruitment</TabsTrigger>
          <TabsTrigger value="leave">Leave</TabsTrigger>
          <TabsTrigger value="organisation">Organisation</TabsTrigger>
          <TabsTrigger value="controls">HR Controls</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="discipline">Discipline</TabsTrigger>
          <TabsTrigger value="benefits">Benefits</TabsTrigger>
          <TabsTrigger value="reports">HR Reports</TabsTrigger>
        </TabsList>

        <EmployeeRegisterTab
          q={q}
          setQ={(value) => {
            setQ(value);
            setPage(1);
          }}
          department={department}
          setDepartment={setDepartment}
          departments={[...new Set(sourceEmployees.map((employee) => employee.department))]}
          sort={sort}
          setSort={setSort}
          employees={paged}
          canApproveLifecycle={Boolean(canApproveLifecycle)}
          onOpenLifecycle={(employee) => void openLifecycle(employee)}
          onOpenOnboarding={(employee) => void openOnboarding(employee)}
          onOpenAccountLink={(employee) => openAccountLink(employee)}
          page={page}
          totalPages={totalPages}
          totalItems={employeeRows.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />

        <AttendanceTab attendance={attendance} />

        <PayrollTab
          token={token}
          payrollRuns={payrollRuns}
          selectedRun={selectedRun}
          payrollMonth={payrollMonth}
          setPayrollMonth={setPayrollMonth}
          payslips={payslips}
          statutory={statutory}
          remittances={remittances}
          loadPayroll={loadPayroll}
        />
        <RecruitmentTab data={recruitmentData} />

        <LeaveTab leaveRows={leaveRows} />

        <OrganisationStructureTab />

        <TabsContent value="controls" className="mt-4">
          <PhaseGWorkflows employees={apiEmployees} />
        </TabsContent>
        <TabsContent value="performance" className="mt-4">
          <P6HrCompletionTabs tab="performance" />
        </TabsContent>
        <TabsContent value="training" className="mt-4">
          <P6HrCompletionTabs tab="training" />
        </TabsContent>
        <TabsContent value="discipline" className="mt-4">
          <P6HrCompletionTabs tab="discipline" />
        </TabsContent>
        <TabsContent value="benefits" className="mt-4">
          <P6HrCompletionTabs tab="benefits" />
        </TabsContent>
        <TabsContent value="reports" className="mt-4">
          <P6HrCompletionTabs tab="reports" />
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(lifecycleEmployee)}
        onOpenChange={(open) => {
          if (!open) setLifecycleEmployee(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <EmployeeLifecycleDialog
            lifecycleEmployee={lifecycleEmployee}
            setLifecycleEmployee={setLifecycleEmployee}
            canRequestLifecycle={Boolean(canRequestLifecycle)}
            canApproveLifecycle={Boolean(canApproveLifecycle)}
            lifecycleType={lifecycleType}
            setLifecycleType={setLifecycleType}
            lifecycleEffectiveDate={lifecycleEffectiveDate}
            setLifecycleEffectiveDate={setLifecycleEffectiveDate}
            lifecycleForm={lifecycleForm}
            setLifecycleForm={setLifecycleForm}
            branches={branches}
            lifecycleSaving={lifecycleSaving}
            submitLifecycleRequest={() => void submitLifecycleRequest()}
            lifecycleLoading={lifecycleLoading}
            lifecycleEvents={lifecycleEvents}
            lifecycleDecisionNote={lifecycleDecisionNote}
            setLifecycleDecisionNote={setLifecycleDecisionNote}
            decideLifecycle={(eventId, decision) => void decideLifecycle(eventId, decision)}
            applyLifecycle={(eventId) => void applyLifecycle(eventId)}
            localDateInputValue={localDateInputValue}
          />
        </DialogContent>
      </Dialog>

      <EmployeeOnboardingDialog
        open={Boolean(onboardingEmployee)}
        employeeName={onboardingEmployee?.name || ""}
        employeeId={onboardingEmployee?.id ? String(onboardingEmployee.id) : null}
        onClose={() => setOnboardingEmployee(null)}
        checklist={onboardingChecklist}
        setChecklist={setOnboardingChecklist}
        saving={onboardingSaving}
        onSaveChecklist={() => void saveOnboardingChecklist()}
        documents={onboardingDocuments}
        documentDraft={documentDraft}
        onDocumentDraftChange={(field, value) =>
          setDocumentDraft((draft) => ({ ...draft, [field]: value }))
        }
        documentSaving={documentSaving}
        onAddDocument={() => void submitEmployeeDocument()}
      />

      <EmployeeAccountLinkDialog
        employeeName={linkingEmployee?.name || ""}
        email={linkEmail}
        saving={linkSaving}
        onEmailChange={setLinkEmail}
        onClose={() => setLinkingEmployee(null)}
        onSubmit={() => void linkEmployeeAccount()}
      />
    </div>
  );
}
