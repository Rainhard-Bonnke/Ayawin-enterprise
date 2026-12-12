// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentViewer } from "./DocumentViewer";

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ token: "test-token" }),
}));

describe("DocumentViewer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads and renders approval history for the document", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        actions: [{ action: "approve", actorId: "Finance Manager", comment: "Verified" }],
      }),
    }));

    render(<DocumentViewer documentType="tax_invoice" documentId="invoice-1" />);

    await waitFor(() => expect(screen.getByText("Approval timeline")).toBeTruthy());
    expect(screen.getByText(/Finance Manager/)).toBeTruthy();
  });
});
