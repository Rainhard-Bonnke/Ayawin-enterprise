// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountingExportActions } from "./AccountingExportActions";

describe("AccountingExportActions", () => {
  afterEach(cleanup);

  it("delegates print, PDF, and workbook actions", () => {
    const onPrint = vi.fn();
    const onPdf = vi.fn();
    const onWorkbook = vi.fn();
    render(<AccountingExportActions onPrint={onPrint} onPdf={onPdf} onWorkbook={onWorkbook} />);
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));
    expect(onPrint).toHaveBeenCalledOnce();
    expect(onPdf).toHaveBeenCalledOnce();
    expect(onWorkbook).toHaveBeenCalledOnce();
  });
});
