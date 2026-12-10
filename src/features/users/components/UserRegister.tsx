import { ArrowUpDown, Trash2 } from "lucide-react";
import type { ApiUser } from "@/lib/api-v1";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { ListPagination } from "@/components/ListPagination";
import { SearchBar } from "@/components/SearchBar";
import { StatusBadge } from "@/components/StatusBadge";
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

export type UserRegisterProps = {
  query: string;
  onQueryChange: (value: string) => void;
  role: string;
  onRoleChange: (value: string) => void;
  roles: string[];
  sort: string;
  onSortChange: (value: string) => void;
  users: ApiUser[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onDeactivate: (user: ApiUser) => Promise<void> | void;
};

export function UserRegister({
  query,
  onQueryChange,
  role,
  onRoleChange,
  roles,
  sort,
  onSortChange,
  users,
  loading,
  error,
  onRetry,
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onDeactivate,
}: UserRegisterProps) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBar value={query} onChange={onQueryChange} placeholder="Search user or email..." />
          <Select value={role} onValueChange={onRoleChange}>
            <SelectTrigger className="w-40" aria-label="Filter by role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              {roles.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger className="w-40" aria-label="Sort users">
              <ArrowUpDown aria-hidden="true" className="mr-2 h-4 w-4" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Sort by name</SelectItem>
              <SelectItem value="role">Sort by role</SelectItem>
              <SelectItem value="status">Sort by status</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Login</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {error ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-destructive">
                  {error}
                  <Button variant="ghost" size="sm" onClick={onRetry}>Retry</Button>
                </TableCell>
              </TableRow>
            ) : loading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  Loading users...
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.full_name}</TableCell>
                  <TableCell className="text-xs">{user.email}</TableCell>
                  <TableCell><Badge variant="outline">{user.role}</Badge></TableCell>
                  <TableCell><StatusBadge status={user.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {user.last_login ? new Date(user.last_login).toLocaleString("en-GB") : "Never"}
                  </TableCell>
                  <TableCell className="text-right">
                    <ConfirmActionDialog
                      title="Deactivate user?"
                      description="This will disable access for the selected user until their account is re-enabled."
                      confirmLabel="Deactivate"
                      onConfirm={() => onDeactivate(user)}
                    >
                      <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                        <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                        Deactivate
                      </Button>
                    </ConfirmActionDialog>
                  </TableCell>
                </TableRow>
              ))
            )}
            {!loading && !error && users.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  No users match your filters.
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
  );
}
