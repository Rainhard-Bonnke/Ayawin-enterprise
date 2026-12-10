// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { v1Api } from "@/lib/api-v1";
import { useList } from "@/lib/queryHooks";
import { queryKeys } from "@/lib/queryKeys";
import { useSettingsActions } from "./useSettingsActions";

describe("useSettingsActions", () => {
  it("uses action mutations and refreshes settings after provider and template actions", async () => {
    const initialize = vi.spyOn(v1Api.integrations, "initializeEtims").mockResolvedValue({ ok: true });
    const testConnection = vi.spyOn(v1Api.integrations, "testEtimsConnection").mockResolvedValue({ ok: true });
    const rotate = vi.spyOn(v1Api.integrations, "rotateMpesaCallbackToken").mockResolvedValue({ ok: true });
    const saveTemplate = vi.spyOn(v1Api.integrations, "saveNotificationTemplate").mockResolvedValue({ ok: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    let reads = 0;
    const { result } = renderHook(() => ({
      workspace: useList(queryKeys.settings.workspace("admin"), async () => ++reads),
      actions: useSettingsActions("token", "admin"),
    }), { wrapper });
    await waitFor(() => expect(result.current.workspace.data).toBe(1));
    await act(async () => {
      await result.current.actions.initializeEtims.mutateAsync(undefined);
      await result.current.actions.testEtims.mutateAsync(undefined);
      await result.current.actions.rotateMpesaCallback.mutateAsync(undefined);
      await result.current.actions.saveNotificationTemplate.mutateAsync({ code: "invoice_overdue", payload: { channel: "email", subject: "Due", body: "Pay" } });
    });
    await waitFor(() => expect(result.current.workspace.data).toBe(5));
    expect(initialize).toHaveBeenCalledWith("token", { environment: "sandbox" });
    expect(testConnection).toHaveBeenCalledWith("token", { environment: "sandbox" });
    expect(rotate).toHaveBeenCalledWith("token", { environment: "sandbox" });
    expect(saveTemplate).toHaveBeenCalledWith("token", "invoice_overdue", { channel: "email", subject: "Due", body: "Pay" });
    client.clear();
  });
});
