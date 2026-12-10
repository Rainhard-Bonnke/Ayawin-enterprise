// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ApiUser } from "@/lib/api-v1";
import { UserRegister } from "./UserRegister";

const sampleUser: ApiUser = {
  id: "user-1",
  username: "amina",
  full_name: "Amina Hassan",
  email: "amina@example.test",
  role: "Sales Rep",
  status: "active",
  phone: "+254700000000",
  two_factor_enabled: true,
  last_login: "2026-11-10T09:30:00.000Z",
};

const baseProps = {
  query: "",
  onQueryChange: vi.fn(),
  role: "all",
  onRoleChange: vi.fn(),
  roles: ["Sales Rep", "Accountant"],
  sort: "name",
  onSortChange: vi.fn(),
  users: [sampleUser],
  loading: false,
  error: null,
  onRetry: vi.fn(),
  page: 1,
  totalPages: 1,
  totalItems: 1,
  pageSize: 10,
  onPageChange: vi.fn(),
  onDeactivate: vi.fn(),
};

describe("UserRegister", () => {
  it("renders users and delegates search changes", async () => {
    const user = userEvent.setup();
    render(<UserRegister {...baseProps} />);
    expect(screen.getByText("Amina Hassan")).toBeDefined();
    expect(screen.getByText("amina@example.test")).toBeDefined();
    expect(screen.getByText("Sales Rep")).toBeDefined();
    const search = screen.getByPlaceholderText("Search user or email...");
    await user.type(search, "amina");
    expect(baseProps.onQueryChange).toHaveBeenCalled();
  });

  it("shows explicit loading, error with retry, and empty states", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<UserRegister {...baseProps} loading />);
    expect(screen.getByText("Loading users...")).toBeDefined();
    rerender(<UserRegister {...baseProps} loading={false} error="Service unavailable" users={[]} />);
    expect(screen.getByText("Service unavailable")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(baseProps.onRetry).toHaveBeenCalledOnce();
    rerender(<UserRegister {...baseProps} loading={false} error={null} users={[]} totalItems={0} />);
    expect(screen.getByText("No users match your filters.")).toBeDefined();
  });

  it("requires confirmation before delegating user deactivation", async () => {
    const user = userEvent.setup();
    render(<UserRegister {...baseProps} />);
    await user.click(screen.getAllByRole("button", { name: /Deactivate/ })[0]);
    expect(baseProps.onDeactivate).not.toHaveBeenCalled();
    const confirmation = screen.getByRole("alertdialog");
    await user.click(within(confirmation).getByRole("button", { name: /Deactivate/ }));
    expect(baseProps.onDeactivate).toHaveBeenCalledWith(sampleUser);
  });
});
