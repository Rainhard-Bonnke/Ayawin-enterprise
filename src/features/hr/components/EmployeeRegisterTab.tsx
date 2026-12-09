import { ArrowUpDown, History } from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { ListPagination } from "@/components/ListPagination";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";
import { KES } from "@/lib/format";
import type { BackendEmployee } from "@/lib/api-types";

type EmployeeRegisterTabProps = {
  q: string;
  setQ: (value: string) => void;
  department: string;
  setDepartment: (value: string) => void;
  departments: string[];
  sort: string;
  setSort: (value: string) => void;
  employees: BackendEmployee[];
  canApproveLifecycle: boolean;
  onOpenLifecycle: (employee: Pick<BackendEmployee, "id" | "name">) => void;
  onOpenOnboarding: (employee: Pick<BackendEmployee, "id" | "name">) => void;
  onOpenAccountLink: (employee: BackendEmployee) => void;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
};

export function EmployeeRegisterTab({
  q,
  setQ,
  department,
  setDepartment,
  departments,
  sort,
  setSort,
  employees,
  canApproveLifecycle,
  onOpenLifecycle,
  onOpenOnboarding,
  onOpenAccountLink,
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: EmployeeRegisterTabProps) {
  return (
    <TabsContent value="employees" className="mt-4">
      <Card>
        <CardContent className="p-4">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SearchBar value={q} onChange={setQ} placeholder="Search employee or role..." />
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="w-44" aria-label="Filter employees by department">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-40" aria-label="Sort employees">
                <ArrowUpDown className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Sort by name</SelectItem>
                <SelectItem value="department">Sort by department</SelectItem>
                <SelectItem value="salary">Sort by salary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Gross Salary</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell className="font-mono text-xs">{employee.id}</TableCell>
                  <TableCell className="font-medium">{employee.name}</TableCell>
                  <TableCell>{employee.department}</TableCell>
                  <TableCell>{employee.role}</TableCell>
                  <TableCell className="text-right">{KES(employee.salary)}</TableCell>
                  <TableCell>
                    <StatusBadge status={employee.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onOpenLifecycle({ id: employee.id, name: employee.name })}
                    >
                      <History className="mr-2 h-4 w-4" />
                      History
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2"
                      onClick={() => onOpenOnboarding({ id: employee.id, name: employee.name })}
                    >
                      Onboarding
                    </Button>
                    {canApproveLifecycle && !employee.user_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-2"
                        onClick={() => onOpenAccountLink(employee)}
                      >
                        Link login
                      </Button>
                    )}
                    {employee.user_id && (
                      <span className="ml-2 text-xs text-muted-foreground">Linked</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {employees.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No employees match your filters.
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
    </TabsContent>
  );
}
