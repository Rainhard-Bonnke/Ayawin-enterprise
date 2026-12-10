import type { User } from "./api-types";
import {
  moduleRegistry,
  registryEntries,
  systemNavigation,
  systemRoutes,
  type ModuleEntry,
} from "@/config/modules";

export type SalesPermission =
  | "sales.order.create"
  | "sales.order.approve"
  | "sales.delivery.post"
  | "sales.invoice.create"
  | "sales.invoice.post"
  | "sales.receipt.create"
  | "sales.receipt.approve"
  | "sales.credit_note.create"
  | "sales.credit_note.approve"
  | "sales.price_override"
  | "sales.discount_approve"
  | "sales.credit_override";

type PermissionUser = Pick<User, "permissions"> | null | undefined;

export function hasPermission(user: PermissionUser, permission: string) {
  return user?.permissions?.includes(permission) ?? false;
}

export function canPerformSalesAction(user: PermissionUser, permission: SalesPermission) {
  return hasPermission(user, permission);
}

function entryForPath(path: string) {
  const pathname = path.split("?")[0];
  return registryEntries
    .filter((entry) => {
      const entryPath = entry.route.split("?")[0];
      return pathname === entryPath || pathname.startsWith(`${entryPath}/`);
    })
    .sort((a, b) => b.route.split("?")[0].length - a.route.split("?")[0].length)[0];
}

export function registryEntryForUrl(url: string) {
  const normalized = url.split("#")[0];
  const [pathname, query = ""] = normalized.split("?");
  const parameters = new URLSearchParams(query);
  const matchingEntries = registryEntries
    .filter((entry) => {
      const [entryPath, entryQuery] = entry.route.split("?");
      if (entryPath !== pathname) return false;
      if (!entryQuery) return true;
      const expected = new URLSearchParams(entryQuery);
      return [...expected].every(([key, value]) => parameters.get(key) === value);
    })
    .sort((left, right) => Number(Boolean(right.route.includes("?"))) - Number(Boolean(left.route.includes("?"))));
  return matchingEntries[0] ?? entryForPath(pathname);
}

export function isRegistryRouteActive(route: string, url: string) {
  const [routePath, routeQuery] = route.split("?");
  const [urlPath, urlQuery = ""] = url.split("?");
  if (routeQuery) {
    const expected = new URLSearchParams(routeQuery);
    const actual = new URLSearchParams(urlQuery);
    return (
      routePath === urlPath && [...expected].every(([key, value]) => actual.get(key) === value)
    );
  }
  if (urlPath === routePath && urlQuery) {
    const hasSpecificRoute = registryEntries.some((entry) => {
      const [entryPath, entryQuery] = entry.route.split("?");
      if (entryPath !== routePath || !entryQuery) return false;
      const expected = new URLSearchParams(entryQuery);
      const actual = new URLSearchParams(urlQuery);
      return [...expected].every(([key, value]) => actual.get(key) === value);
    });
    if (hasSpecificRoute) return false;
  }
  return urlPath === routePath || urlPath.startsWith(`${routePath}/`);
}

export function canAccessPath(user: PermissionUser, path: string) {
  const pathname = path.split("?")[0];
  if (systemRoutes.includes(pathname as (typeof systemRoutes)[number])) {
    if (pathname === "/")
      return (
        registryEntries.some((entry) =>
          [...entry.permissions.viewCodes, ...entry.permissions.actionCodes].some((code) =>
            hasPermission(user, code),
          ),
        ) || systemNavigation[1].viewCodes.some((code) => hasPermission(user, code))
      );
    if (pathname === "/my-work")
      return ["hr.self.view", "hr.view", "sales.view", "finance.view", "fleet.view"].some((code) =>
        hasPermission(user, code),
      );
    if (pathname === "/leave-attendance") return hasPermission(user, "hr.view");
    return true;
  }
  const matched = registryEntryForUrl(path);
  const canonicalAccess = Boolean(
    matched &&
    [...matched.permissions.viewCodes, ...matched.permissions.actionCodes].some((permission) =>
      hasPermission(user, permission),
    ),
  );
  const crossLinkAccess = moduleRegistry.some((module) =>
    module.crossLinks?.some(
      (crossLink) =>
        pathname === crossLink.route.split("?")[0] &&
        crossLink.permissionCodes.some((code) => hasPermission(user, code)),
    ),
  );
  return canonicalAccess || crossLinkAccess;
}

export function requiredPermissionsForPath(path: string) {
  const pathname = path.split("?")[0];
  if (pathname === "/my-work")
    return ["hr.self.view", "hr.view", "sales.view", "finance.view", "fleet.view"];
  if (pathname === "/leave-attendance") return ["hr.view"];
  const matched = registryEntryForUrl(path);
  return matched ? [...matched.permissions.viewCodes, ...matched.permissions.actionCodes] : [];
}

export function firstAllowedPath(user: PermissionUser) {
  return registryEntries.find((entry) => canAccessPath(user, entry.route))?.route ?? "/login";
}

export function navigationAllowedForUser(user: PermissionUser, url: string) {
  return canAccessPath(user, url);
}

export function visibleModulesForUser(user: PermissionUser) {
  return moduleRegistry
    .map((module) => {
      const visibleIds = new Set(
        module.entries
          .filter((item) =>
            item.permissions.viewCodes.some((permission) => hasPermission(user, permission)),
          )
          .map((item) => item.id),
      );
      for (const item of module.entries) {
        if (!visibleIds.has(item.id)) continue;
        let parentId = item.parentId;
        while (parentId) {
          const parent = module.entries.find((candidate) => candidate.id === parentId);
          if (!parent) break;
          visibleIds.add(parent.id);
          parentId = parent.parentId;
        }
      }
      return {
        ...module,
        entries: module.entries.filter((item) => visibleIds.has(item.id)),
        crossLinks: module.crossLinks?.filter((link) =>
          link.permissionCodes.some((permission) => hasPermission(user, permission)),
        ),
      };
    })
    .filter((module) => module.entries.length > 0);
}

export function searchVisibleModules(user: PermissionUser, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  const modules = visibleModulesForUser(user);
  if (!normalized) return modules;
  return modules.flatMap((module) => {
    const moduleMatches = module.title.toLocaleLowerCase().includes(normalized);
    const matched = new Set(
      module.entries
        .filter((entry) => moduleMatches || entry.title.toLocaleLowerCase().includes(normalized))
        .map((entry) => entry.id),
    );
    for (const entry of module.entries) {
      if (!matched.has(entry.id)) continue;
      let parentId = entry.parentId;
      while (parentId) {
        const parent = module.entries.find((candidate) => candidate.id === parentId);
        if (!parent) break;
        matched.add(parent.id);
        parentId = parent.parentId;
      }
    }
    const entries = module.entries.filter((entry) => matched.has(entry.id));
    const crossLinks = module.crossLinks?.filter(
      (link) => moduleMatches || link.title.toLocaleLowerCase().includes(normalized),
    );
    return entries.length || crossLinks?.length ? [{ ...module, entries, crossLinks }] : [];
  });
}

export function canSeeModuleEntry(user: PermissionUser, item: Pick<ModuleEntry, "permissions">) {
  return item.permissions.viewCodes.some((permission) => hasPermission(user, permission));
}

export function visibleSystemNavigationForUser(user: PermissionUser) {
  return systemNavigation.filter((entry) =>
    entry.route === "/"
      ? canAccessPath(user, "/")
      : entry.viewCodes.some((permission) => hasPermission(user, permission)),
  );
}
