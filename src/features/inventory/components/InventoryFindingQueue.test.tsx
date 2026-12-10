// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { InventoryFinding } from "@/lib/api-v1";
import { InventoryFindingQueue } from "./InventoryFindingQueue";

const finding: InventoryFinding = {
  id: "finding-1",
  category: "stockout",
  severity: "high",
  confidence: 0.85,
  title: "Low stock: Orange Soda",
  finding: "Available stock is below the reorder point.",
  recommendation: "Review purchase requirements.",
  status: "open",
  created_at: "2026-11-15T00:00:00.000Z",
};

describe("InventoryFindingQueue", () => {
  it("renders finding evidence and delegates review actions", () => {
    const onAnalyze = vi.fn();
    const onReview = vi.fn();
    render(
      <InventoryFindingQueue
        findings={[finding]}
        onAnalyze={onAnalyze}
        onReview={onReview}
      />,
    );

    expect(screen.getByText("Inventory review queue")).toBeTruthy();
    expect(screen.getByText(finding.finding)).toBeTruthy();
    expect(screen.getByText("Rule confidence 85%")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run stock checks" }));
    fireEvent.click(screen.getByRole("button", { name: "Acknowledge" }));
    fireEvent.click(screen.getByRole("button", { name: /Resolve/ }));
    expect(onAnalyze).toHaveBeenCalledOnce();
    expect(onReview).toHaveBeenNthCalledWith(1, finding, "acknowledged");
    expect(onReview).toHaveBeenNthCalledWith(2, finding, "resolved");
  });

  it("shows the loading empty state and disables analysis while running", () => {
    render(
      <InventoryFindingQueue
        findings={[]}
        loading
        analyzing
        onAnalyze={vi.fn()}
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByText("Loading stock review queue…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Checking stock…" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("explains when there are no open findings", () => {
    render(<InventoryFindingQueue findings={[]} onAnalyze={vi.fn()} onReview={vi.fn()} />);
    expect(screen.getByText("No open rule findings. Run a stock check to review current exceptions.")).toBeTruthy();
  });
});
