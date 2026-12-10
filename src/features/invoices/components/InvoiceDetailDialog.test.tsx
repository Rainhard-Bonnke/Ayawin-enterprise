// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackendInvoice } from "@/lib/api-types";
import { InvoiceDetailDialog } from "./InvoiceDetailDialog";

afterEach(cleanup);

const invoice: BackendInvoice = {
  id: "INV-001", internalId: "invoice-id", date: "2026-11-01", due: "2026-11-30",
  customer: "Kifaru Traders", kraPin: "P123456789A", etr: "ETR-001", etimsStatus: "accepted",
  subtotal: 1000, excise: 0, vat: 160, total: 1160, status: "Sent",
};

const props = {
  invoice, canPostInvoice: false, canCreateReceipt: false,
  verifyHashInput: "", verifyResult: null, mpesaPhone: "", mpesaAmount: "1160",
  mpesaSubmitting: false, mpesaRequest: null, onOpenChange: vi.fn(), onVerifyHashChange: vi.fn(),
  onVerify: vi.fn(), onCopyHash: vi.fn(), onOpenVerification: vi.fn(), onDownloadCertificate: vi.fn(),
  onPhoneChange: vi.fn(), onAmountChange: vi.fn(), onRequestMpesa: vi.fn(), onPrint: vi.fn(),
  onPost: vi.fn(), onDownloadPdf: vi.fn(), onEmail: vi.fn(), onMarkPaid: vi.fn(),
  onDownloadReceipt: vi.fn(), onExport: vi.fn(),
};

describe("InvoiceDetailDialog", () => {
  it("renders invoice totals and only exposes receipt actions when permitted", () => {
    render(<InvoiceDetailDialog {...props} canCreateReceipt />);
    expect(screen.getByText("INV-001")).toBeTruthy();
    expect(screen.getByText("KES 1,160")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mark Paid" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Post invoice" })).toBeNull();
  });

  it("shows post for a permitted draft and hides collection controls for paid invoices", () => {
    const { rerender } = render(<InvoiceDetailDialog {...props} invoice={{ ...invoice, status: "Draft" }} canPostInvoice />);
    expect(screen.getByRole("button", { name: "Post invoice" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mark Paid" })).toBeNull();
    rerender(<InvoiceDetailDialog {...props} invoice={{ ...invoice, status: "Paid" }} canPostInvoice canCreateReceipt />);
    expect(screen.queryByRole("button", { name: "Post invoice" })).toBeNull();
    expect(screen.getByRole("button", { name: "Download Receipt" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send STK request" })).toBeNull();
  });
});
