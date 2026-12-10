import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ShieldCheck } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/lib/auth";
import { normalizeApiUser, v1Api, type ApiUser } from "@/lib/api-v1";
import { queryKeys } from "@/lib/queryKeys";
import { EMPTY_ARRAY, useList } from "@/lib/queryHooks";
import { useUrlSearchParam } from "@/lib/urlSearchState";
import { trackEvent } from "@/lib/event-tracker";
import { describeNetworkScope } from "@/lib/security";
import { toast } from "sonner";
import { useCreateUserInvite } from "@/features/users/hooks/useCreateUserInvite";
import { useUpdateRolePermissions } from "@/features/users/hooks/useUpdateRolePermissions";
import { useUserSecurityActions } from "@/features/users/hooks/useUserSecurityActions";
import { useUserAdministrationActions } from "@/features/users/hooks/useUserAdministrationActions";
import { UserRegister } from "@/features/users/components/UserRegister";
import { ActiveSessionsPanel } from "@/features/users/components/ActiveSessionsPanel";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ipAllowlistSchema,
  mfaSetupSchema,
  mfaVerificationSchema,
  userInviteSchema,
  userRoleSchema,
  type IpAllowlistFormValues,
  type MfaSetupFormValues,
  type MfaVerificationFormValues,
  type UserInviteFormValues,
  type UserRoleFormValues,
} from "@/features/users/schemas";

const roleColor: Record<string, string> = {
  Admin: "",
  Manager: "",
  "Sales Rep": "",
  Warehouse: "",
  Accountant: "",
  Driver: "",
};
const EMPTY_USERS: ApiUser[] = [];

export function UsersPage() {
  const { token, user } = useAuth();
  const [q, setQ] = useUrlSearchParam("q", "");
  const [role, setRole] = useUrlSearchParam("role", "all");
  const [sort, setSort] = useUrlSearchParam("sort", "name");
  const [pageValue, setPageValue] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number(pageValue) || 1);
  const setPage = (next: number) => setPageValue(String(Math.max(1, next)));
  const [inviteOpen, setInviteOpen] = useState(false);
  const inviteForm = useForm<UserInviteFormValues>({
    resolver: zodResolver(userInviteSchema),
    defaultValues: {
      username: "",
      full_name: "",
      email: "",
      role: "Sales Rep",
      phone: "",
      password: "",
    },
  });
  const {
    register: registerInvite,
    handleSubmit: handleInviteSubmit,
    setValue: setInviteValue,
    getValues: getInviteValue,
    watch: watchInvite,
    formState: { errors: inviteErrors },
  } = inviteForm;
  const roleForm = useForm<UserRoleFormValues>({
    resolver: zodResolver(userRoleSchema),
    defaultValues: { name: "", description: "" },
  });
  const allowlistForm = useForm<IpAllowlistFormValues>({
    resolver: zodResolver(ipAllowlistSchema),
    defaultValues: { cidr: "", description: "", role_id: "" },
  });
  const setupMfaForm = useForm<MfaSetupFormValues>({
    resolver: zodResolver(mfaSetupSchema),
    defaultValues: { password: "" },
  });
  const verifyMfaForm = useForm<MfaVerificationFormValues>({
    resolver: zodResolver(mfaVerificationSchema),
    defaultValues: { otp: "" },
  });
  const getAllowlistValue = allowlistForm.getValues;
  const setAllowlistValue = allowlistForm.setValue;
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [draftPermissions, setDraftPermissions] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [savingRolePermissions, setSavingRolePermissions] = useState(false);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(Boolean(user?.mfa_enabled));
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [mfaSaving, setMfaSaving] = useState(false);
  const [allowlistSaving, setAllowlistSaving] = useState(false);
  const pageSize = 5;
  const usersQuery = useList(
    [...queryKeys.users.list(), user?.id],
    async ({ signal }) => (await v1Api.users.list(token!, "", signal)).map(normalizeApiUser),
    { enabled: Boolean(token) },
  );
  const createInviteAction = useCreateUserInvite(token);
  const updateRolePermissionsAction = useUpdateRolePermissions(token, user?.id);
  const securityActions = useUserSecurityActions(token, user?.id);
  const administrationActions = useUserAdministrationActions(token, user?.id);
  const rows: ApiUser[] = usersQuery.data ?? EMPTY_USERS;
  const loading = usersQuery.isPending;
  const rolesQuery = useList(
    queryKeys.users.roles(user?.id),
    async ({ signal }) => {
      const [roles, permissions] = await Promise.all([
        v1Api.roles.list(token!, signal),
        v1Api.roles.permissions(token!, signal),
      ]);
      return { roles, permissions };
    },
    { enabled: Boolean(token) },
  );
  const roleRows = rolesQuery.data?.roles ?? EMPTY_ARRAY;
  const roleOptions = roleRows.map(({ id, name }) => ({ id, name }));
  const permissionRows = rolesQuery.data?.permissions ?? EMPTY_ARRAY;
  const roleDataLoading = rolesQuery.isPending;
  const roleDataError = rolesQuery.error?.message ?? null;
  const securityQuery = useList(
    queryKeys.users.security(user?.id),
    async ({ signal }) => {
      const [allowlistRows, sessionRows] = await Promise.all([
        v1Api.users.listIpWhitelist(token!, signal),
        v1Api.users.listSessions(token!, signal),
      ]);
      return { allowlistRows, sessionRows };
    },
    { enabled: Boolean(token) },
  );
  const allowlistRows = securityQuery.data?.allowlistRows ?? [];
  const sessionRows = securityQuery.data?.sessionRows ?? [];
  useEffect(() => {
    setSelectedRoleId((current) =>
      roleRows.length && (!current || !roleRows.some((row) => row.id === current))
        ? roleRows[0].id
        : current,
    );
    const currentRole = getInviteValue("role");
    if (roleRows.length && !roleRows.some((row) => row.name === currentRole)) {
      setInviteValue("role", roleRows[0].name);
    }
  }, [roleRows, getInviteValue, setInviteValue]);

  const refetchRoles = rolesQuery.refetch;
  const loadRoleData = useCallback(async () => {
    if (token) return refetchRoles();
  }, [token, refetchRoles]);

  useEffect(() => {
    const activeRole = roleRows.find((role) => role.id === selectedRoleId);
    setDraftPermissions(new Set((activeRole?.permissions ?? []).map(String)));
  }, [selectedRoleId, roleRows]);

  useEffect(() => {
    if (roleOptions.length && !getAllowlistValue("role_id")) {
      setAllowlistValue("role_id", roleOptions[0].id);
    }
  }, [roleOptions, getAllowlistValue, setAllowlistValue]);

  useEffect(() => {
    setMfaEnabled(Boolean(user?.mfa_enabled));
  }, [user?.mfa_enabled]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, Array<{ id: string; code: string; action: string }>>();
    for (const permission of permissionRows) {
      const module = permission.module || "General";
      const moduleRows = groups.get(module) ?? [];
      moduleRows.push({ id: permission.id, code: permission.code, action: permission.action });
      groups.set(
        module,
        moduleRows.sort((a, b) => a.code.localeCompare(b.code)),
      );
    }
    return Array.from(groups.entries()).map(([module, rows]) => ({ module, rows }));
  }, [permissionRows]);

  const saveRolePermissions = async () => {
    if (!token || !selectedRoleId) return;
    setSavingRolePermissions(true);
    try {
      await updateRolePermissionsAction.mutateAsync({
        roleId: selectedRoleId,
        permissionCodes: Array.from(draftPermissions),
      });
      toast.success("Role permissions updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update permissions");
    } finally {
      setSavingRolePermissions(false);
    }
  };

  const createRole = async (values: UserRoleFormValues) => {
    if (!token) return;
    setSaving(true);
    try {
      const created = await administrationActions.createRole.mutateAsync({
        name: values.name,
        description: values.description || undefined,
      });
      if (created.id) setSelectedRoleId(String(created.id));
      roleForm.reset({ name: "", description: "" });
      setRoleDialogOpen(false);
      toast.success(`Role ${values.name} created`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create role");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(
    () =>
      rows
        .filter(
          (u) =>
            (role === "all" || u.role === role) &&
            (u.full_name.toLowerCase().includes(q.toLowerCase()) ||
              u.email.toLowerCase().includes(q.toLowerCase()) ||
              u.username.toLowerCase().includes(q.toLowerCase())),
        )
        .sort((a, b) => {
          if (sort === "role") return a.role.localeCompare(b.role);
          if (sort === "status") return a.status.localeCompare(b.status);
          return a.full_name.localeCompare(b.full_name);
        }),
    [rows, role, q, sort],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const createInvite = async (values: UserInviteFormValues) => {
    if (!token) return;
    setSaving(true);
    try {
      const role_id = roleOptions.find((r) => r.name === values.role)?.id;
      const created = await createInviteAction.mutateAsync({
        ...values,
        phone: values.phone || undefined,
        role_id,
      });
      void trackEvent({
        action: "user_created",
        entityType: "user",
        entityId: String(created.id),
        details: { username: created.username, role: created.role },
        scenario: "hr",
        context: { username: created.username, role: created.role },
      });
      toast.success(`User ${created.full_name} created`);
      setInviteOpen(false);
      inviteForm.reset({
        username: "",
        full_name: "",
        email: "",
        role: values.role,
        phone: "",
        password: "",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create user");
    } finally {
      setSaving(false);
    }
  };

  const setupMfa = async (values: MfaSetupFormValues) => {
    if (!token) return;
    setMfaSaving(true);
    try {
      setMfaSetup(await administrationActions.setupMfa.mutateAsync(values.password));
      verifyMfaForm.reset({ otp: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start MFA setup");
    } finally {
      setMfaSaving(false);
    }
  };

  const verifyMfa = async (values: MfaVerificationFormValues) => {
    if (!token) return;
    setMfaSaving(true);
    try {
      const result = await administrationActions.verifyMfa.mutateAsync(values.otp);
      setRecoveryCodes(result.recovery_codes);
      setMfaEnabled(result.mfa_enabled);
      setMfaSetup(null);
      setupMfaForm.reset({ password: "" });
      verifyMfaForm.reset({ otp: "" });
      toast.success("Multi-factor authentication enabled");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to verify MFA token");
    } finally {
      setMfaSaving(false);
    }
  };

  const createIpWhitelistRule = async (values: IpAllowlistFormValues) => {
    if (!token) return;
    setAllowlistSaving(true);
    try {
      await securityActions.createAllowlist.mutateAsync({
        cidr: values.cidr,
        description: values.description || undefined,
        role_id: values.role_id || undefined,
      });
      allowlistForm.reset({ cidr: "", description: "", role_id: values.role_id });
      toast.success("IP allowlist rule created");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create the allowlist rule");
    } finally {
      setAllowlistSaving(false);
    }
  };

  const revokeSession = async (sessionId: string) => {
    if (!token) return;
    try {
      await securityActions.revokeSession.mutateAsync(sessionId);
      toast.success("Session revoked");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to revoke session");
    }
  };

  return (
    <div>
      <PageHeader
        title="Users & Access Control"
        description="Role-based permissions across all modules, plus password reset, activity logs and 2FA."
        actions={
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Invite User
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Invite User</DialogTitle>
                <DialogDescription>
                  Create a new ERP account and assign a module role.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleInviteSubmit(createInvite)}>
                <div className="grid gap-4 py-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-username">Username</Label>
                    <Input
                      id="invite-username"
                      autoComplete="username"
                      {...registerInvite("username")}
                      aria-invalid={Boolean(inviteErrors.username)}
                    />
                    {inviteErrors.username && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.username.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-full-name">Full name</Label>
                    <Input
                      id="invite-full-name"
                      autoComplete="name"
                      {...registerInvite("full_name")}
                      aria-invalid={Boolean(inviteErrors.full_name)}
                    />
                    {inviteErrors.full_name && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.full_name.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-email">Email</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      autoComplete="email"
                      {...registerInvite("email")}
                      aria-invalid={Boolean(inviteErrors.email)}
                    />
                    {inviteErrors.email && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.email.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-phone">Phone</Label>
                    <Input
                      id="invite-phone"
                      type="tel"
                      autoComplete="tel"
                      {...registerInvite("phone")}
                      aria-invalid={Boolean(inviteErrors.phone)}
                    />
                    {inviteErrors.phone && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.phone.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-password">Initial password</Label>
                    <Input
                      id="invite-password"
                      type="password"
                      autoComplete="new-password"
                      {...registerInvite("password")}
                      aria-invalid={Boolean(inviteErrors.password)}
                    />
                    {inviteErrors.password && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.password.message}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label htmlFor="invite-role">Role</Label>
                    <Select
                      value={watchInvite("role")}
                      onValueChange={(value) =>
                        setInviteValue("role", value, { shouldValidate: true })
                      }
                    >
                      <SelectTrigger id="invite-role" aria-invalid={Boolean(inviteErrors.role)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(roleOptions.length
                          ? roleOptions.map((r) => r.name)
                          : Object.keys(roleColor)
                        ).map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {inviteErrors.role && (
                      <p className="text-sm text-destructive" role="alert">
                        {inviteErrors.role.message}
                      </p>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Creating…" : "Create user"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "Users", v: String(rows.length) },
          {
            l: "Active",
            v: String(rows.filter((u) => u.status.toLowerCase() === "active").length),
          },
          { l: "2FA Enabled", v: String(rows.filter((u) => u.two_factor_enabled).length) },
          { l: "Recent Logins", v: String(rows.filter((u) => u.last_login).length) },
        ].map((k) => (
          <Card key={k.l}>
            <CardContent className="p-4">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{k.l}</div>
              <div className="mt-1 text-2xl font-bold">{k.v}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Your multi-factor authentication</h2>
              <p className="text-sm text-muted-foreground">
                {mfaEnabled
                  ? "MFA is enabled for your account."
                  : "Add an authenticator app to protect your account."}
              </p>
            </div>
          </div>

          {!mfaEnabled && !mfaSetup && (
            <form
              onSubmit={setupMfaForm.handleSubmit(setupMfa)}
              className="grid gap-3 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor="mfa-current-password">Current password</Label>
                <Input
                  id="mfa-current-password"
                  type="password"
                  autoComplete="current-password"
                  {...setupMfaForm.register("password")}
                  aria-invalid={Boolean(setupMfaForm.formState.errors.password)}
                />
                {setupMfaForm.formState.errors.password && (
                  <p className="text-sm text-destructive" role="alert">
                    {setupMfaForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={mfaSaving}>
                  {mfaSaving ? "Starting..." : "Set up MFA"}
                </Button>
              </div>
            </form>
          )}

          {mfaSetup && (
            <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Authenticator setup key</Label>
                <code className="block break-all rounded-md bg-muted p-3 text-sm">
                  {mfaSetup.secret}
                </code>
                <p className="break-all text-xs text-muted-foreground">{mfaSetup.otpauth_url}</p>
              </div>
              <form
                onSubmit={verifyMfaForm.handleSubmit(verifyMfa)}
                className="flex flex-col justify-end gap-2"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="mfa-verification-code">6-digit verification code</Label>
                  <Input
                    id="mfa-verification-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    {...verifyMfaForm.register("otp")}
                    aria-invalid={Boolean(verifyMfaForm.formState.errors.otp)}
                  />
                  {verifyMfaForm.formState.errors.otp && (
                    <p className="text-sm text-destructive" role="alert">
                      {verifyMfaForm.formState.errors.otp.message}
                    </p>
                  )}
                </div>
                <Button type="submit" disabled={mfaSaving}>
                  {mfaSaving ? "Verifying..." : "Verify and enable"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setMfaSetup(null);
                    setupMfaForm.reset({ password: "" });
                    verifyMfaForm.reset({ otp: "" });
                  }}
                  disabled={mfaSaving}
                >
                  Cancel setup
                </Button>
              </form>
            </div>
          )}

          {recoveryCodes && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4" role="status">
              <div className="font-semibold">Save your recovery codes now</div>
              <p className="mb-3 text-sm text-muted-foreground">
                Each code can be used once. They will not be shown again after you dismiss this
                panel.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {recoveryCodes.map((code) => (
                  <code key={code} className="rounded bg-background px-2 py-1 text-center text-sm">
                    {code}
                  </code>
                ))}
              </div>
              <Button className="mt-3" variant="outline" onClick={() => setRecoveryCodes(null)}>
                Dismiss recovery codes
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Access restriction rules</h2>
              <p className="text-sm text-muted-foreground">
                Restrict sign-ins to trusted networks before users can access the ERP.
              </p>
            </div>
          </div>

          <form
            onSubmit={allowlistForm.handleSubmit(createIpWhitelistRule)}
            className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
          >
            <div className="space-y-1.5">
              <Label htmlFor="allowlist-cidr">CIDR range</Label>
              <Input
                id="allowlist-cidr"
                placeholder="10.36.0.0/16"
                {...allowlistForm.register("cidr")}
                aria-invalid={Boolean(allowlistForm.formState.errors.cidr)}
              />
              {allowlistForm.formState.errors.cidr && (
                <p className="text-sm text-destructive" role="alert">
                  {allowlistForm.formState.errors.cidr.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="allowlist-role">Role scope</Label>
              <Select
                value={allowlistForm.watch("role_id") || roleOptions[0]?.id || ""}
                onValueChange={(value) =>
                  allowlistForm.setValue("role_id", value, { shouldValidate: true })
                }
              >
                <SelectTrigger id="allowlist-role">
                  <SelectValue placeholder="Choose role" />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={allowlistSaving}>
                {allowlistSaving ? "Saving…" : "Add rule"}
              </Button>
            </div>
          </form>

          <div className="mt-4 space-y-2">
            {allowlistRows.length === 0 && (
              <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                No IP allowlist rules configured for this company.
              </div>
            )}
            {allowlistRows.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{describeNetworkScope(rule)}</div>
                  {rule.description && (
                    <div className="text-xs text-muted-foreground">{rule.description}</div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={async () => {
                    if (!token) return;
                    try {
                      await securityActions.deleteAllowlist.mutateAsync(rule.id);
                      toast.success("IP allowlist rule removed");
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : "Unable to remove rule");
                    }
                  }}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <ActiveSessionsPanel
        sessions={sessionRows}
        loading={securityQuery.isPending}
        error={securityQuery.error instanceof Error ? securityQuery.error.message : null}
        onRetry={() => void securityQuery.refetch()}
        onRevoke={(sessionId) => void revokeSession(sessionId)}
      />

      <UserRegister
        query={q}
        onQueryChange={(value) => { setQ(value); setPage(1); }}
        role={role}
        onRoleChange={(value) => { setRole(value); setPage(1); }}
        roles={roleOptions.length ? roleOptions.map((item) => item.name) : Object.keys(roleColor)}
        sort={sort}
        onSortChange={(value) => { setSort(value); setPage(1); }}
        users={paged}
        loading={loading}
        error={usersQuery.error instanceof Error ? usersQuery.error.message : usersQuery.isError ? "Failed to load users" : null}
        onRetry={() => void usersQuery.refetch()}
        page={page}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onDeactivate={async (selectedUser) => {
          if (!token) return;
          await administrationActions.deactivateUser.mutateAsync(selectedUser.id);
          void trackEvent({
            action: "user_deactivated",
            entityType: "user",
            entityId: String(selectedUser.id),
            details: { name: selectedUser.full_name, email: selectedUser.email, role: selectedUser.role },
            scenario: "hr",
            context: { name: selectedUser.full_name, role: selectedUser.role },
          });
          toast.success(`User ${selectedUser.full_name} deactivated`);
        }}
      />

      <Card className="mt-6">
        <CardContent className="p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Roles & permissions</h2>
              <p className="text-sm text-muted-foreground">
                Review the live ERP permission matrix and update access for each role.
              </p>
            </div>
            <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Create role</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create new role</DialogTitle>
                  <DialogDescription>
                    Define a role and assign permissions after creation.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={roleForm.handleSubmit(createRole)}>
                  <div className="space-y-4 py-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="new-role-name">Role name</Label>
                      <Input
                        id="new-role-name"
                        {...roleForm.register("name")}
                        aria-invalid={Boolean(roleForm.formState.errors.name)}
                      />
                      {roleForm.formState.errors.name && (
                        <p className="text-sm text-destructive" role="alert">
                          {roleForm.formState.errors.name.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="new-role-description">Description</Label>
                      <Input
                        id="new-role-description"
                        {...roleForm.register("description")}
                        aria-invalid={Boolean(roleForm.formState.errors.description)}
                      />
                      {roleForm.formState.errors.description && (
                        <p className="text-sm text-destructive" role="alert">
                          {roleForm.formState.errors.description.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setRoleDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Creating…" : "Create role"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
              <div className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Roles
              </div>
              {roleDataLoading && (
                <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  Loading roles...
                </div>
              )}
              {roleDataError && (
                <div className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
                  <p>{roleDataError}</p>
                  <Button variant="ghost" size="sm" onClick={() => void loadRoleData()}>
                    Retry
                  </Button>
                </div>
              )}
              {!roleDataLoading && !roleDataError && roleRows.length === 0 && (
                <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                  No roles loaded.
                </div>
              )}
              {!roleDataError &&
                roleRows.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={[
                      "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                      selectedRoleId === role.id
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background hover:bg-muted",
                    ].join(" ")}
                  >
                    <span className="font-medium">{role.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {role.permissions?.length ?? 0}
                    </span>
                  </button>
                ))}
            </div>

            <div className="rounded-xl border p-3">
              {roleDataError ? (
                <div className="flex h-full min-h-56 items-center justify-center text-sm text-muted-foreground">
                  Role permissions are unavailable. Retry loading the roles list.
                </div>
              ) : roleDataLoading ? (
                <div className="flex h-full min-h-56 items-center justify-center text-sm text-muted-foreground">
                  Loading permission matrix...
                </div>
              ) : selectedRoleId ? (
                <>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                        Active role
                      </div>
                      <div className="text-lg font-semibold">
                        {roleRows.find((role) => role.id === selectedRoleId)?.name}
                      </div>
                    </div>
                    <Button onClick={saveRolePermissions} disabled={savingRolePermissions}>
                      {savingRolePermissions ? "Saving…" : "Save permissions"}
                    </Button>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {groupedPermissions.map(({ module, rows }) => (
                      <div key={module} className="rounded-lg border p-3">
                        <div className="mb-2 text-sm font-semibold text-foreground">{module}</div>
                        <div className="space-y-2">
                          {rows.map((permission) => {
                            const checked = draftPermissions.has(permission.code);
                            return (
                              <label
                                key={permission.id}
                                className="flex cursor-pointer items-start gap-3 rounded-md border border-transparent px-2 py-1.5 hover:border-border hover:bg-muted/50"
                              >
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() =>
                                    setDraftPermissions((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(permission.code)) next.delete(permission.code);
                                      else next.add(permission.code);
                                      return next;
                                    })
                                  }
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium capitalize">
                                    {permission.action}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {permission.code}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex h-full min-h-56 items-center justify-center text-sm text-muted-foreground">
                  Select a role to manage permissions.
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  inputMode,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type={type}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
