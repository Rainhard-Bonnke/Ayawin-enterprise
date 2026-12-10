// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LeadRegister } from "./LeadRegister";

const leads = [
  {
    id: "lead-1",
    lead_no: "LD-001",
    company_name: "Nairobi Traders",
    contact_name: "Amina Hassan",
    email: "amina@example.test",
    source: "Referral",
    estimated_value: 25000,
    status: "new",
  },
];

describe("LeadRegister", () => {
  afterEach(cleanup);

  it("renders leads and delegates search, stage, convert, and archive actions", async () => {
    const user = userEvent.setup();
    const onSearchChange = vi.fn();
    const onStageChange = vi.fn();
    const onConvert = vi.fn();
    const onArchive = vi.fn();
    render(
      <LeadRegister
        leads={leads}
        query=""
        onQueryChange={onSearchChange}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        canManage
        onStageChange={onStageChange}
        onConvert={onConvert}
        onArchive={onArchive}
      />,
    );
    expect(screen.getByText("Nairobi Traders")).toBeDefined();
    await user.type(screen.getByPlaceholderText("Search leads"), "nai");
    expect(onSearchChange).toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText("Stage for Nairobi Traders"), "qualified");
    expect(onStageChange).toHaveBeenCalledWith(leads[0], "qualified");
    await user.click(screen.getByRole("button", { name: "Convert" }));
    await user.click(screen.getByRole("button", { name: "Archive Nairobi Traders" }));
    expect(onConvert).toHaveBeenCalledWith(leads[0]);
    expect(onArchive).toHaveBeenCalledWith(leads[0]);
  });

  it("shows state messages and disables workflow actions without permission", async () => {
    const { rerender } = render(
      <LeadRegister
        leads={leads}
        query=""
        onQueryChange={vi.fn()}
        loading
        error={null}
        onRetry={vi.fn()}
        canManage={false}
        onStageChange={vi.fn()}
        onConvert={vi.fn()}
        onArchive={vi.fn()}
      />,
    );
    expect(screen.getByText("Loading leads…")).toBeDefined();
    expect((screen.getByRole("button", { name: "Convert" }) as HTMLButtonElement).disabled).toBe(true);
    rerender(
      <LeadRegister
        leads={[]}
        query=""
        onQueryChange={vi.fn()}
        loading={false}
        error="CRM unavailable"
        onRetry={vi.fn()}
        canManage={false}
        onStageChange={vi.fn()}
        onConvert={vi.fn()}
        onArchive={vi.fn()}
      />,
    );
    expect(screen.getByText("CRM unavailable")).toBeDefined();
    rerender(
      <LeadRegister
        leads={[]}
        query=""
        onQueryChange={vi.fn()}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        canManage={false}
        onStageChange={vi.fn()}
        onConvert={vi.fn()}
        onArchive={vi.fn()}
      />,
    );
    expect(screen.getByText("No leads match this search.")).toBeDefined();
  });
});
