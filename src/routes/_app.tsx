import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Search, LogOut, ChevronRight, CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import {
  canAccessPath,
  canSeeModuleEntry,
  registryEntryForUrl,
  requiredPermissionsForPath,
} from "@/lib/rbac";
import { useRouterState } from "@tanstack/react-router";
import { AppSidebar } from "@/components/AppSidebar";
import {
  legacyRouteRedirects,
  moduleRegistry,
  moduleNavigationItems,
  registryEntries,
  systemNavigation,
} from "@/config/modules";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { v1Api } from "@/lib/api-v1";

export const Route = createFileRoute("/_app")({
  beforeLoad: ({ location }) => {
    const target = legacyRouteRedirects[location.pathname];
    if (!target) return;
    const sourceUrl = new URL(location.href, "http://router.local");
    const targetUrl = new URL(target, sourceUrl.origin);
    sourceUrl.searchParams.forEach((value, key) => {
      if (!targetUrl.searchParams.has(key)) targetUrl.searchParams.set(key, value);
    });
    throw redirect({ href: `${targetUrl.pathname}${targetUrl.search}` });
  },
  component: AppLayout,
});

function workspaceForPath(path: string) {
  if (path.startsWith("/my-work")) return "hr";
  return (
    registryEntries
      .filter((entry) => {
        const route = entry.route.split("?")[0];
        return path === route || path.startsWith(`${route}/`);
      })
      .sort((left, right) => right.route.split("?")[0].length - left.route.split("?")[0].length)[0]
      ?.moduleId ?? "overview"
  );
}

function AppLayout() {
  const navigate = useNavigate();
  const { user, token, loading, logout } = useAuth();
  const [commandOpen, setCommandOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const url = useRouterState({ select: (state) => state.location.href });
  const path = url.split("?")[0];
  const isPos = path.startsWith("/pos");
  const activeEntry = registryEntryForUrl(url);
  const activeSystemEntry = systemNavigation.find((item) => item.route === path);
  const pageTitle = isPos
    ? "Point of Sale"
    : (activeEntry?.title ?? activeSystemEntry?.title ?? "Workspace");
  const userName = user?.full_name || user?.username || "User";
  const initials = userName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/login", replace: true });
      return;
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    document.body.dataset.erpWorkspace = workspaceForPath(path);
    return () => {
      delete document.body.dataset.erpWorkspace;
    };
  }, [path]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const refresh = async () => {
      try {
        const result = await v1Api.platform.notifications(token);
        if (active) setUnreadNotifications(Number(result.unread_count || 0));
      } catch {
        if (active) setUnreadNotifications(0);
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="rounded-xl border border-border bg-muted p-8 text-center">
          <div className="text-sm font-semibold text-foreground">Loading secure session...</div>
        </div>
      </div>
    );
  }

  if (user && !canAccessPath(user, url)) {
    const required = requiredPermissionsForPath(url);
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6">
        <section role="alert" className="max-w-lg space-y-3 rounded-xl border bg-card p-6">
          <h1 className="text-lg font-semibold">You don’t have access to this workspace</h1>
          <p className="text-sm text-muted-foreground">
            Ask an administrator to grant one of these permissions:{" "}
            {required.join(", ") || "No route permission is registered"}.
          </p>
        </section>
      </main>
    );
  }

  return (
    <SidebarProvider>
      {!isPos && <AppSidebar />}
      <SidebarInset className="min-h-svh">
        <header className="erp-topbar sticky top-0 z-20 flex h-17 shrink-0 items-center gap-3 px-4 sm:px-6">
          {!isPos && (
            <SidebarTrigger className="rounded-md border border-border bg-background hover:bg-muted" />
          )}
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/ayawin-wordmark.svg"
              alt="Ayawin Stock Solutions"
              className="hidden h-10 w-auto max-w-44 shrink-0 object-contain sm:block"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#a0183c]">
                <span>Ayawin Stock Solution</span>
                <ChevronRight className="h-3 w-3" />
                <span className="truncate text-[#28598d]">
                  {activeEntry
                    ? `${activeEntry.moduleTitle} › ${pageTitle}`
                    : `Workspace › ${pageTitle}`}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">Business workspace</div>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search"
              onClick={() => setCommandOpen(true)}
              className="hidden rounded-md border border-border/70 bg-background/70 hover:bg-muted sm:inline-flex"
            >
              <Search className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Help and support"
              className="hidden rounded-md border border-border/70 bg-background/70 hover:bg-muted sm:inline-flex"
              asChild
            >
              <a href="mailto:ayawin.ke@gmail.com">
                <CircleHelp className="h-4 w-4" />
              </a>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              className="relative rounded-md border border-border/70 bg-background/70 hover:bg-muted"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-destructive px-1 text-[10px] leading-4 text-destructive-foreground">
                  {unreadNotifications > 99 ? "99+" : unreadNotifications}
                </span>
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md border border-border/70 bg-background/70 hover:bg-muted sm:hidden"
            >
              <LogOut className="h-4 w-4" />
            </Button>
            <ThemeToggle />
            <div className="hidden h-9 items-center gap-2 border-l border-border pl-3 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-[#a0183c] to-[#28598d] text-[11px] font-bold text-white shadow-md shadow-blue-950/20">
                {initials}
              </div>
              <div className="max-w-32 leading-tight">
                <div className="truncate text-xs font-semibold text-foreground">{userName}</div>
                <div className="truncate text-[10px] capitalize text-muted-foreground">
                  {user?.role || "Staff"}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="ml-1 h-8 w-8 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        <main
          aria-label="Workspace"
          className="anchor-workspace flex-1 p-4 sm:p-6 lg:p-7"
          data-workspace={workspaceForPath(path)}
        >
          <Outlet />
        </main>
      </SidebarInset>
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder="Search modules and workspaces…" />
        <CommandList>
          <CommandEmpty>No authorised workspace found.</CommandEmpty>
          <CommandGroup heading="Workspace">
            {systemNavigation
              .filter((entry) => canAccessPath(user, entry.route))
              .map((entry) => (
                <CommandItem
                  key={entry.id}
                  value={entry.title}
                  onSelect={() => {
                    setCommandOpen(false);
                    navigate({ to: entry.route as never });
                  }}
                >
                  <entry.icon className="h-4 w-4" />
                  {entry.title}
                </CommandItem>
              ))}
          </CommandGroup>
          {moduleRegistry.map((module) => (
            <CommandGroup key={module.id} heading={module.title}>
              {moduleNavigationItems(module).map((item) => {
                if (item.kind === "entry" && canSeeModuleEntry(user, item.entry)) {
                  return (
                    <CommandItem
                      key={item.entry.id}
                      value={`${module.title} ${item.entry.title}`}
                      onSelect={() => {
                        setCommandOpen(false);
                        navigate({ to: item.entry.route as never });
                      }}
                    >
                      <item.entry.icon className="h-4 w-4" />
                      {item.entry.title}
                    </CommandItem>
                  );
                }
                if (item.kind === "crossLink" && canAccessPath(user, item.link.route)) {
                  return (
                    <CommandItem
                      key={item.link.id}
                      value={`${module.title} ${item.link.title}`}
                      onSelect={() => {
                        setCommandOpen(false);
                        navigate({ to: item.link.route as never });
                      }}
                    >
                      {item.link.title} (link)
                    </CommandItem>
                  );
                }
                return null;
              })}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </SidebarProvider>
  );
}
