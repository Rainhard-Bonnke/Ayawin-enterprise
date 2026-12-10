// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionToken } from "@/lib/api-v1";
import { ActiveSessionsPanel } from "./ActiveSessionsPanel";

const session: SessionToken = {
  id: "session-1",
  user_id: "user-1",
  full_name: "Amina Hassan",
  username: "amina",
  email: "amina@example.test",
  session_type: "administrator",
  device_info: "Chrome on Windows",
  ip_address: "192.0.2.10",
};

describe("ActiveSessionsPanel", () => {
  afterEach(cleanup);

  it("shows session identity and delegates revocation", async () => {
    const user = userEvent.setup();
    const onRevoke = vi.fn();
    render(
      <ActiveSessionsPanel sessions={[session]} loading={false} error={null} onRetry={vi.fn()} onRevoke={onRevoke} />,
    );
    expect(screen.getByText("Amina Hassan")).toBeDefined();
    expect(screen.getByText("amina@example.test")).toBeDefined();
    expect(screen.getByText(/Chrome on Windows/)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Revoke" }));
    expect(onRevoke).toHaveBeenCalledWith("session-1");
  });

  it("shows loading, retryable error, and empty states", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(
      <ActiveSessionsPanel sessions={[]} loading error={null} onRetry={onRetry} onRevoke={vi.fn()} />,
    );
    expect(screen.getByText("Loading active sessions…")).toBeDefined();
    rerender(
      <ActiveSessionsPanel
        sessions={[]}
        loading={false}
        error="Sessions could not be loaded"
        onRetry={onRetry}
        onRevoke={vi.fn()}
      />,
    );
    expect(screen.getByText("Sessions could not be loaded")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
    rerender(
      <ActiveSessionsPanel sessions={[]} loading={false} error={null} onRetry={onRetry} onRevoke={vi.fn()} />,
    );
    expect(screen.getByText("No active sessions for this company.")).toBeDefined();
  });
});
