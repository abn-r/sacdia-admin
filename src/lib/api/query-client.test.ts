import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/client";
import { queryClientConfig } from "@/lib/api/query-client";

const { retry } = queryClientConfig.defaultOptions.queries;

describe("query retry", () => {
  it.each([400, 401, 403, 404, 429])("does not repeat a %i", (status) => {
    expect(retry(0, new ApiError("x", status, null))).toBe(false);
  });

  it("repeats a server or network failure once", () => {
    expect(retry(0, new ApiError("x", 503, null))).toBe(true);
    expect(retry(1, new ApiError("x", 503, null))).toBe(false);
    expect(retry(0, new TypeError("Failed to fetch"))).toBe(true);
  });
});
