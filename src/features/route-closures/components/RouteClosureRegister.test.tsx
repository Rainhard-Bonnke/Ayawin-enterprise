// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteClosureRecord } from "@/lib/api-v1";
import { RouteClosureRegister } from "./RouteClosureRegister";

afterEach(cleanup);

const closure: RouteClosureRecord = {
  id: "closure-1",
  route_code: "NAIROBI-WEST",
  route_date: "2026-11-16",
  driver_user_id: "driver-1",
  driver_name: "A. Driver",
  status: "submitted",
  delivery_count: 4,
  proof_pending_count: 0,
  discrepancy_count: 1,
  invoice_value: 1250,
  matched_collection: 1200,
  declared_collection: 1200,
  collection_variance: 0,
};

describe("RouteClosureRegister", () => {
  it("shows closure details and requires a review note for a discrepancy", () => {
    const onReview = vi.fn();
    const onReviewNoteChange = vi.fn();
    const props = {
      routeDate: "2026-11-16",
      closures: [closure],
      loading: false,
      canReview: true,
      saving: false,
      onDateChange: vi.fn(),
      onReviewNoteChange,
      onReview,
    };
    const { rerender } = render(
      <RouteClosureRegister
        reviewNotes={{}}
        {...props}
      />,
    );

    expect(screen.getByText("NAIROBI-WEST")).toBeTruthy();
    expect(screen.getByText("1 discrepancies")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Approve/ }).hasAttribute("disabled")).toBe(true);
    fireEvent.change(screen.getByLabelText("Review note for NAIROBI-WEST"), {
      target: { value: "Checked proof" },
    });
    expect(onReviewNoteChange).toHaveBeenCalledWith("closure-1", "Checked proof");
    rerender(<RouteClosureRegister {...props} reviewNotes={{ "closure-1": "Checked proof" }} />);
    expect(screen.getByRole("button", { name: /Approve/ }).hasAttribute("disabled")).toBe(false);
  });

  it("shows loading and empty register states", () => {
    const { rerender } = render(
      <RouteClosureRegister
        routeDate="2026-11-16"
        closures={[]}
        loading
        canReview={false}
        saving={false}
        reviewNotes={{}}
        onDateChange={vi.fn()}
        onReviewNoteChange={vi.fn()}
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByText("Loading route closures…")).toBeTruthy();
    rerender(
      <RouteClosureRegister
        routeDate="2026-11-16"
        closures={[]}
        loading={false}
        canReview={false}
        saving={false}
        reviewNotes={{}}
        onDateChange={vi.fn()}
        onReviewNoteChange={vi.fn()}
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByText("No route closures for this service date.")).toBeTruthy();
  });
});
