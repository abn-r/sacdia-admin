// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));

import { ApiError, apiRequest, isApiUnavailable, requestTimeoutMs } from "@/lib/api/client";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type FetchStub = (url: URL, init: RequestInit) => Promise<Response>;

describe("server request timeout", () => {
  it("cuts a read the API never answers and reports it as unavailable", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn<FetchStub>(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetchMock);

    const pending = apiRequest("/auth/me", { token: "jwt" }).catch((e: unknown) => e);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(requestTimeoutMs("GET"));
    const error = await pending;

    expect(error).toMatchObject({ status: 504 });
    expect(isApiUnavailable(error)).toBe(true);
  });

  it("sends reads without a signal, so Next merges equal ones in a render", async () => {
    const fetchMock = vi.fn<FetchStub>(async () => Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/catalogs/club-types", { token: "jwt" });
    await apiRequest("/auth/me", { token: "jwt", fresh: true });
    await apiRequest("/auth/me/context", { token: "jwt", method: "PATCH", body: {} });

    const signals = fetchMock.mock.calls.map(([, init]) => init.signal);
    expect(signals).toEqual([undefined, expect.any(AbortSignal), expect.any(AbortSignal)]);
  });

  it("gives writes more time than reads", () => {
    expect(requestTimeoutMs("POST")).toBeGreaterThan(requestTimeoutMs("GET"));
  });
});

describe("isApiUnavailable", () => {
  it.each([
    [429, true],
    [500, true],
    [503, true],
    [401, false],
    [403, false],
    [404, false],
  ])("%i -> %s", (status, expected) => {
    expect(isApiUnavailable(new ApiError("x", status, null))).toBe(expected);
  });

  it("ignores other errors, such as Next redirects", () => {
    expect(isApiUnavailable(new Error("NEXT_REDIRECT"))).toBe(false);
  });
});
