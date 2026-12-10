// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useAction, useDocument, useList } from "./queryHooks";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function createWrapper(queryClient: QueryClient) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("shared query hooks", () => {
  it("loads typed data and invalidates the list after a successful action", async () => {
    let value = "before";
    let listRequests = 0;
    server.use(
      http.get("http://localhost/api/v1/test-records", () => {
        listRequests += 1;
        return HttpResponse.json({ value });
      }),
      http.post("http://localhost/api/v1/test-records", async () => {
        value = "after";
        return HttpResponse.json({ saved: true });
      }),
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = createWrapper(client);
    const { result } = renderHook(
      () => {
        const list = useList(["test-records"], async ({ signal }) => {
          const response = await fetch("http://localhost/api/v1/test-records", { signal });
          return (await response.json()) as { value: string };
        });
        const save = useAction({
          mutationFn: async (_input: void) => {
            const response = await fetch("http://localhost/api/v1/test-records", {
              method: "POST",
            });
            return (await response.json()) as { saved: boolean };
          },
          invalidate: [["test-records"]],
        });
        return { list, save };
      },
      { wrapper },
    );

    await waitFor(() => expect(result.current.list.data?.value).toBe("before"));
    await act(async () => {
      await result.current.save.mutateAsync(undefined);
    });
    await waitFor(() => expect(result.current.list.data?.value).toBe("after"));
    expect(result.current.save.data?.saved).toBe(true);
    expect(listRequests).toBeGreaterThanOrEqual(2);
    client.clear();
  });

  it("keeps a document query disabled until its document is available", async () => {
    const loadDocument = vi.fn(async () => ({ id: "doc-1", value: "loaded" }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useDocument(["documents", "doc-1"], loadDocument, { enabled }),
      { initialProps: { enabled: false }, wrapper: createWrapper(client) },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(loadDocument).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.data?.value).toBe("loaded"));
    expect(loadDocument).toHaveBeenCalledOnce();
    client.clear();
  });

  it("does not invalidate cached lists when an action fails", async () => {
    let listRequests = 0;
    server.use(
      http.get("http://localhost/api/v1/test-records", () => {
        listRequests += 1;
        return HttpResponse.json({ value: "current" });
      }),
      http.post("http://localhost/api/v1/test-records", () =>
        HttpResponse.json({ message: "write rejected" }, { status: 500 }),
      ),
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(
      () => {
        const list = useList(["test-records"], async ({ signal }) => {
          const response = await fetch("http://localhost/api/v1/test-records", { signal });
          return (await response.json()) as { value: string };
        });
        const save = useAction({
          mutationFn: async () => {
            const response = await fetch("http://localhost/api/v1/test-records", {
              method: "POST",
            });
            if (!response.ok) throw new Error("write rejected");
            return response.json();
          },
          invalidate: [["test-records"]],
        });
        return { list, save };
      },
      { wrapper: createWrapper(client) },
    );

    await waitFor(() => expect(result.current.list.data?.value).toBe("current"));
    await act(async () => {
      await expect(result.current.save.mutateAsync(undefined)).rejects.toThrow("write rejected");
    });
    expect(result.current.save.isError).toBe(true);
    expect(listRequests).toBe(1);
    client.clear();
  });
});
