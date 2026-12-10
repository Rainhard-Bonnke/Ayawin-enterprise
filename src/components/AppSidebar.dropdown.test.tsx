// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { moduleRegistry } from "@/config/modules";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";

const state = vi.hoisted(() => ({ user: null as Record<string, unknown> | null, path: "/" }));

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: state.user, token: null }) }));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string; href: string } }) => unknown;
  }) => select({ location: { pathname: state.path, href: state.path } }),
  Link: ({
    to,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

describe("AppSidebar module dropdown rows", () => {
  afterEach(cleanup);

  beforeEach(() => {
    state.path = "/sales/crm/leads?tab=leads";
    state.user = {
      id: "admin-1",
      role: "Admin",
      permissions: [
        ...new Set(
          moduleRegistry.flatMap((module) =>
            module.entries.flatMap((entry) => entry.permissions.viewCodes),
          ),
        ),
      ],
    };
  });

  it("opens the active module and keeps its rows manually collapsible", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SidebarProvider>
          <AppSidebar />
        </SidebarProvider>
      </QueryClientProvider>,
    );

    const salesDropdown = screen.getByRole("button", { name: "Sales" });
    expect(salesDropdown.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /^Customer Relationship Management$/ })).toBeDefined();
    await user.click(salesDropdown);
    expect(salesDropdown.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: /^Customer Relationship Management$/ })).toBeNull();
    await user.click(salesDropdown);
    expect(salesDropdown.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /^Customer Relationship Management$/ })).toBeDefined();

    const financeDropdown = screen.getByRole("button", { name: "Finance and Accounting" });
    await user.click(financeDropdown);
    expect(financeDropdown.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /Multi-currency/ }).getAttribute("href")).toBe(
      "/multi-currency",
    );
    client.clear();
  });

  it("opens the parent module for the canonical Delivery workspace", () => {
    state.path = "/delivery";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SidebarProvider>
          <AppSidebar />
        </SidebarProvider>
      </QueryClientProvider>,
    );
    const salesDropdown = screen.getByRole("button", { name: "Sales" });
    expect(salesDropdown.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: /^Delivery Management$/ })).toBeDefined();
    client.clear();
  });

  it("keeps every module closed on the dashboard route", () => {
    state.path = "/";
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SidebarProvider>
          <AppSidebar />
        </SidebarProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("button", { name: "Sales" }).getAttribute("aria-expanded")).toBe(
      "false",
    );
    expect(
      screen.getByRole("button", { name: "Finance and Accounting" }).getAttribute("aria-expanded"),
    ).toBe("false");
    expect(screen.queryByRole("link", { name: /^Customer Relationship Management$/ })).toBeNull();
    client.clear();
  });
});
