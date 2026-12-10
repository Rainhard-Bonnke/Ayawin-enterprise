// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotificationTemplateForm } from "./NotificationTemplateForm";

describe("NotificationTemplateForm", () => {
  afterEach(cleanup);

  it("delegates template edits and save action", () => {
    const onBodyChange = vi.fn();
    const onSave = vi.fn();
    render(<NotificationTemplateForm code="invoice_overdue" channel="email" subject="Due" body="Hello" onCodeChange={vi.fn()} onChannelChange={vi.fn()} onSubjectChange={vi.fn()} onBodyChange={onBodyChange} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText("Template body"), { target: { value: "Updated message" } });
    fireEvent.click(screen.getByRole("button", { name: "Save template" }));
    expect(onBodyChange).toHaveBeenCalledWith("Updated message");
    expect(onSave).toHaveBeenCalledOnce();
  });
});
