import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/BrandMark";
import { moduleNavigationItems } from "@/config/modules";
import { useAuth } from "@/lib/auth";
import {
  canSeeModuleEntry,
  hasPermission,
  isRegistryRouteActive,
  searchVisibleModules,
  visibleModulesForUser,
  visibleSystemNavigationForUser,
} from "@/lib/rbac";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { v1Api } from "@/lib/api-v1";

type VisibleModule = ReturnType<typeof visibleModulesForUser>[number];

function SidebarTreeEntry({
  module,
  entry,
  user,
  path,
  depth = 0,
  collapsed = false,
  onNavigate,
  alertCount = 0,
  pendingApprovalCount = 0,
}: {
  module: VisibleModule;
  entry: VisibleModule["entries"][number];
  user: ReturnType<typeof useAuth>["user"];
  path: string;
  depth?: number;
  collapsed?: boolean;
  onNavigate?: () => void;
  alertCount?: number;
  pendingApprovalCount?: number;
}) {
  const permitted = canSeeModuleEntry(user, entry);
  const active = isRegistryRouteActive(entry.route, path);
  const children = module.entries.filter((candidate) => candidate.parentId === entry.id);
  return (
    <div>
      {permitted ? (
        <Link
          to={entry.route}
          onClick={onNavigate}
          title={collapsed ? entry.title : undefined}
          className={`flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm ${depth ? "ml-5 text-xs" : ""} ${active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
        >
          <entry.icon className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">{entry.title}</span>}
          {!collapsed && entry.id === "reorder-alerts" && alertCount > 0 && (
            <Badge
              aria-label={`${alertCount} inventory alerts`}
              className="ml-auto h-5 min-w-5 justify-center px-1"
            >
              {alertCount}
            </Badge>
          )}
          {!collapsed && entry.id === "approvals-inbox" && pendingApprovalCount > 0 && (
            <Badge
              aria-label={`${pendingApprovalCount} pending approvals`}
              className="ml-auto h-5 min-w-5 justify-center px-1"
            >
              {pendingApprovalCount}
            </Badge>
          )}
        </Link>
      ) : (
        <div className="px-3 py-2 text-xs font-semibold text-sidebar-foreground/70">
          {entry.title}
        </div>
      )}
      {!collapsed &&
        children.map((child) => (
          <SidebarTreeEntry
            key={child.id}
            module={module}
            entry={child}
            user={user}
            path={path}
            depth={depth + 1}
            collapsed={collapsed}
            onNavigate={onNavigate}
            alertCount={alertCount}
            pendingApprovalCount={pendingApprovalCount}
          />
        ))}
    </div>
  );
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const path = useRouterState({ select: (state) => state.location.href });
  const modules = visibleModulesForUser(user);
  const systemItems = visibleSystemNavigationForUser(user);
  const isActive = (route: string) => isRegistryRouteActive(route, path);

  return (
    <nav className="px-2 py-4">
      <div className="mb-3 grid gap-1">
        {systemItems.map((item) => (
          <Link
            key={item.id}
            to={item.route}
            onClick={onNavigate}
            className={`flex h-11 items-center gap-2 rounded-lg px-3 text-sm ${isActive(item.route) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"}`}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.title}</span>
          </Link>
        ))}
      </div>
      {modules.map((module) => (
        <section key={module.id} className="mb-3">
          <h2 className="px-2 pb-1 text-xs font-medium text-muted-foreground">{module.title}</h2>
          <div className="grid gap-1">
            {moduleNavigationItems(module).map((item) =>
              item.kind === "entry" ? (
                <SidebarTreeEntry
                  key={item.entry.id}
                  module={module}
                  entry={item.entry}
                  user={user}
                  path={path}
                  onNavigate={onNavigate}
                />
              ) : (
                <Link
                  key={item.link.id}
                  to={item.link.route}
                  onClick={onNavigate}
                  className={`ml-7 block rounded-md px-2 py-1 text-xs ${isRegistryRouteActive(item.link.route, path) ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "text-sidebar-foreground/70 hover:bg-sidebar-accent"}`}
                >
                  {item.link.title} (link)
                </Link>
              ),
            )}
          </div>
        </section>
      ))}
    </nav>
  );
}

export function AppSidebar() {
  const { state } = useSidebar();
  const { user, token } = useAuth();
  const [search, setSearch] = useState("");
  const collapsed = state === "collapsed";
  const path = useRouterState({ select: (routerState) => routerState.location.href });
  const isActive = (route: string) => isRegistryRouteActive(route, path);
  const modules = searchVisibleModules(user, search);
  const systemItems = visibleSystemNavigationForUser(user);
  const activeRoutes = modules.flatMap((module) =>
    module.entries
      .filter((entry) => canSeeModuleEntry(user, entry))
      .map((entry) => ({ moduleId: module.id, route: entry.route })),
  );
  const activeCrossLinks = modules.flatMap((module) =>
    (module.crossLinks ?? []).map((link) => ({ moduleId: module.id, route: link.route })),
  );
  const activeModuleId =
    activeRoutes
      .filter(({ route }) => isRegistryRouteActive(route, path))
      .sort((left, right) => right.route.length - left.route.length)[0]?.moduleId ??
    activeCrossLinks.find(({ route }) => isRegistryRouteActive(route, path))?.moduleId;
  const [expandedModules, setExpandedModules] = useState(
    () => new Set(activeModuleId ? [activeModuleId] : []),
  );

  useEffect(() => {
    if (!activeModuleId) return;
    setExpandedModules((current) => {
      if (current.has(activeModuleId)) return current;
      return new Set(current).add(activeModuleId);
    });
  }, [activeModuleId]);

  const approvalsQuery = useList(
    queryKeys.approvals.inbox("my_pending"),
    ({ signal }) => v1Api.platform.approvalInbox(token!, "my_pending", signal),
    {
      enabled: Boolean(
        token && (hasPermission(user, "approvals.view") || hasPermission(user, "foundation.view")),
      ),
      refetchInterval: 60_000,
    },
  );
  const alertsQuery = useList(
    queryKeys.inventory.reorderAlerts(),
    ({ signal }) => v1Api.inventory.reorderAlerts(token!, 50, signal),
    { enabled: Boolean(token && hasPermission(user, "inventory.view")), refetchInterval: 60_000 },
  );
  const pendingApprovalCount = (approvalsQuery.data ?? []).filter(
    (request) => request.status === "pending",
  ).length;
  const inventoryAlertCount = (alertsQuery.data ?? []).length;

  return (
    <Sidebar collapsible="icon" className="erp-sidebar border-r border-sidebar-border bg-sidebar">
      <SidebarHeader className="shrink-0 border-b border-sidebar-border/80 px-3 py-3">
        <Link to="/" className="block px-1">
          <BrandMark compact={collapsed} />
        </Link>
      </SidebarHeader>
      <SidebarContent className="gap-1 overflow-y-auto overscroll-contain px-2 py-4">
        {!collapsed && (
          <div className="relative mb-2 px-1">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
            />
            <Input
              aria-label="Search workspaces"
              placeholder="Search workspaces"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 pl-9"
            />
          </div>
        )}
        {systemItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {systemItems.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.route)}
                      className="h-10 rounded-xl px-3 text-sm"
                    >
                      <Link to={item.route}>
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                        {!collapsed && item.id === "my-work" && pendingApprovalCount > 0 && (
                          <Badge
                            aria-label={`${pendingApprovalCount} pending approvals`}
                            className="ml-auto h-5 min-w-5 justify-center px-1"
                          >
                            {pendingApprovalCount}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
        {modules.map((module) => (
          <Collapsible
            key={module.id}
            open={expandedModules.has(module.id)}
            onOpenChange={(open) =>
              setExpandedModules((current) => {
                const next = new Set(current);
                if (open) next.add(module.id);
                else next.delete(module.id);
                return next;
              })
            }
          >
            <SidebarGroup className="mb-2">
              {!collapsed && (
                <CollapsibleTrigger className="group flex h-8 w-full items-center justify-between rounded-md px-2 text-left text-[10px] font-bold tracking-[0.18em] text-cyan-100/55 hover:bg-sidebar-accent">
                  <span>{module.title}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 transition-transform group-data-[state=open]:rotate-180"
                  />
                </CollapsibleTrigger>
              )}
              <CollapsibleContent asChild>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-1">
                    {moduleNavigationItems(module).map((item) =>
                      item.kind === "entry" ? (
                        <SidebarMenuItem key={item.entry.id}>
                          <SidebarTreeEntry
                            module={module}
                            entry={item.entry}
                            user={user}
                            path={path}
                            collapsed={collapsed}
                            alertCount={inventoryAlertCount}
                            pendingApprovalCount={pendingApprovalCount}
                          />
                        </SidebarMenuItem>
                      ) : (
                        <SidebarMenuItem key={item.link.id}>
                          <SidebarMenuButton
                            asChild
                            isActive={isActive(item.link.route)}
                            className="h-9 rounded-xl px-3 text-xs text-sidebar-foreground/70"
                          >
                            <Link to={item.link.route}>
                              <span>{item.link.title} (link)</span>
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ),
                    )}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
