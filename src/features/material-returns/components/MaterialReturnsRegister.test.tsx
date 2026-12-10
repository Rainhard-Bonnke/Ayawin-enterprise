// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaterialReturnsRegister } from "./MaterialReturnsRegister";

afterEach(cleanup);

describe("MaterialReturnsRegister", () => {
  it("shows explicit empty states and delegates receiving a posted issue", () => {
    const onReceiveReturn = vi.fn();
    render(
      <MaterialReturnsRegister
        issues={[
          {
            id: "issue-1",
            issue_no: "ISS-001",
            issue_date: "2026-11-01",
            recipient_name: "Warehouse team",
            request_no: "REQ-001",
            status: "posted",
            quantity: 12,
          },
        ]}
        returns={[]}
        loading={false}
        canReceiveReturn
        onReceiveReturn={onReceiveReturn}
      />,
    );

    expect(screen.getByText("Returns recorded").parentElement?.textContent).toContain("0");
    expect(screen.getByText("No material returns recorded yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Receive return" }));
    expect(onReceiveReturn).toHaveBeenCalledWith(expect.objectContaining({ id: "issue-1" }));
  });

  it("does not offer returns for unposted issues", () => {
    render(
      <MaterialReturnsRegister
        issues={[
          {
            id: "issue-draft",
            issue_no: "ISS-DRAFT",
            issue_date: "2026-11-01",
            recipient_name: "Warehouse team",
            request_no: "REQ-001",
            status: "draft",
            quantity: 12,
          },
        ]}
        returns={[]}
        loading={false}
        canReceiveReturn
        onReceiveReturn={vi.fn()}
      />,
    );

    expect(screen.queryByText("ISS-DRAFT")).toBeNull();
    expect(screen.queryByRole("button", { name: "Receive return" })).toBeNull();
    expect(screen.getByText("No posted material issues are available for return.")).toBeTruthy();
  });

  it("hides the return action from users without material-return permission", () => {
    render(
      <MaterialReturnsRegister
        issues={[
          {
            id: "issue-1",
            issue_no: "ISS-001",
            issue_date: "2026-11-01",
            recipient_name: "Warehouse team",
            request_no: "REQ-001",
            status: "posted",
            quantity: 12,
          },
        ]}
        returns={[]}
        loading={false}
        canReceiveReturn={false}
        onReceiveReturn={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Receive return" })).toBeNull();
  });

  it("shows loading states while the issue and return registers are fetching", () => {
    render(
      <MaterialReturnsRegister
        issues={[]}
        returns={[]}
        loading
        canReceiveReturn
        onReceiveReturn={vi.fn()}
      />,
    );

    expect(screen.getByText("Loading posted material issues...")).toBeTruthy();
    expect(screen.getByText("Loading material returns...")).toBeTruthy();
  });
});
