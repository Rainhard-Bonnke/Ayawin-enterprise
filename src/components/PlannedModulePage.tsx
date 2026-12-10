import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { registryEntries } from "@/config/modules";
import { useAuth } from "@/lib/auth";
import { canAccessPath, canSeeModuleEntry, requiredPermissionsForPath } from "@/lib/rbac";

function AccessDenied({ route, parentRoute }: { route: string; parentRoute: string }) {
  const permissions = requiredPermissionsForPath(route);
  return (
    <Card role="alert">
      <CardContent className="space-y-3 p-6">
        <h1 className="text-lg font-semibold">You don’t have access to this workspace</h1>
        <p className="text-sm text-muted-foreground">
          Required permission: {permissions.join(", ") || "No route permission is registered"}
        </p>
        <Link className="text-sm underline" to={parentRoute}>
          Return to the parent module
        </Link>
      </CardContent>
    </Card>
  );
}

function RegistryLandingPage({ route, includeOutlet }: { route: string; includeOutlet: boolean }) {
  const { user } = useAuth();
  const entry = registryEntries.find((candidate) => candidate.route === route);
  if (!entry) {
    return (
      <Card role="alert">
        <CardContent className="p-6">
          <h1 className="font-semibold">Workspace not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">This route is not registered.</p>
        </CardContent>
      </Card>
    );
  }
  if (!canAccessPath(user, route)) {
    const parentRoute =
      registryEntries.find((candidate) => candidate.id === entry.parentId)?.route ?? "/";
    return <AccessDenied route={route} parentRoute={parentRoute} />;
  }

  const children = registryEntries.filter(
    (candidate) => candidate.parentId === entry.id && canSeeModuleEntry(user, candidate),
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title={entry.title}
        description={entry.description ?? `Choose a ${entry.title.toLocaleLowerCase()} workspace.`}
      />
      {children.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {children.map((child) => (
            <Link
              key={child.id}
              to={child.route}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full transition-colors hover:bg-muted/60">
                <CardContent className="flex items-center gap-3 p-5">
                  <child.icon aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                  <span className="font-medium">{child.title}</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            No child workspaces are available to your role.
          </CardContent>
        </Card>
      )}
      {includeOutlet && <Outlet />}
    </div>
  );
}

export function PlannedModulePage({
  route,
  description,
  parentRoute,
}: {
  route: string;
  description: string;
  parentRoute: string;
}) {
  const { user } = useAuth();
  const entry = registryEntries.find((candidate) => candidate.route === route);
  const title = entry?.title ?? "Planned workspace";
  if (!canAccessPath(user, route)) {
    return <AccessDenied route={route} parentRoute={parentRoute} />;
  }

  return (
    <div className="space-y-5">
      <PageHeader title={title} description={description} />
      <Card>
        <CardContent className="p-6">
          <p className="font-medium">This workspace is planned.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The route and permission are registered. The working screens will be delivered in a
            later phase.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function ModuleLandingPage({ route }: { route: string }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  if (path !== route) return <Outlet />;
  return <RegistryLandingPage route={route} includeOutlet />;
}

export function RegistryWorkspacePage() {
  const route = useRouterState({ select: (state) => state.location.pathname });
  const entry = registryEntries.find((candidate) => candidate.route === route);
  if (!entry) {
    return (
      <Card role="alert">
        <CardContent className="p-6">
          <h1 className="font-semibold">Workspace not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">This route is not registered.</p>
        </CardContent>
      </Card>
    );
  }
  if (registryEntries.some((candidate) => candidate.parentId === entry.id)) {
    return <RegistryLandingPage route={route} includeOutlet={false} />;
  }

  const parentRoute =
    registryEntries.find((candidate) => candidate.id === entry.parentId)?.route ?? "/";
  return (
    <PlannedModulePage
      route={route}
      description={
        entry.description ??
        `${entry.title} is registered and permission-gated; its working screen is planned.`
      }
      parentRoute={parentRoute}
    />
  );
}
