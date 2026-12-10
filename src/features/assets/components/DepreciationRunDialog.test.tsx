// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { depreciationRunSchema, type DepreciationRunValues } from "../schemas";
import { DepreciationRunDialog } from "./DepreciationRunDialog";

function Harness({ onSubmit }: { onSubmit: (values: DepreciationRunValues) => void }) {
  const form = useForm<DepreciationRunValues>({
    resolver: zodResolver(depreciationRunSchema),
    defaultValues: { period_start: "2026-11-01", period_end: "2026-11-30" },
  });
  return <DepreciationRunDialog open onOpenChange={vi.fn()} form={form} onSubmit={form.handleSubmit(onSubmit)} />;
}

describe("DepreciationRunDialog", () => {
  afterEach(cleanup);

  it("submits the validated period to the page-owned workflow", async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    expect(screen.getByLabelText("Period start")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Post run" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
      { period_start: "2026-11-01", period_end: "2026-11-30" },
      expect.any(Object),
    ));
  });
});
