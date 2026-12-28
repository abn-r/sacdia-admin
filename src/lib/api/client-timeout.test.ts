// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => new Headers(),
}));

import { ApiError, apiRequest, isApiUnavailable, requestTimeoutMs } from "@/lib/api/client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("server request timeout", () => {
  it("cuts a request the API never answers and reports it as unavailable", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("timed out", "TimeoutError")), 5);
      return controller.signal;
    });
    vi.stubGlobal(
      "fetch",
      (_url: URL, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
        }),
    );

    const error = await apiRequest("/auth/me", { token: "jwt" }).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 504 });
    expect(isApiUnavailable(error)).toBe(true);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(requestTimeoutMs("GET"));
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
