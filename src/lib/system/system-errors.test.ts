import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { getSystemActionErrorKey, isRunDetachedError, isRunningRecently, STALE_RUNNING_THRESHOLD_MS } from "./system-errors";

describe("getSystemActionErrorKey", () => {
  it("maps statuses to a readable reason", () => {
    expect(getSystemActionErrorKey(new ApiError("x", 403, null))).toBe("forbidden");
    expect(getSystemActionErrorKey(new ApiError("x", 404, null))).toBe("notFound");
    expect(getSystemActionErrorKey(new ApiError("x", 409, null))).toBe("conflict");
    expect(getSystemActionErrorKey(new ApiError("x", 429, null))).toBe("rateLimited");
    expect(getSystemActionErrorKey(new ApiError("x", 500, { message: "secret" }))).toBe("generic");
    expect(getSystemActionErrorKey(new Error("boom"))).toBe("generic");
  });

  it("resolves backend codes before the status", () => {
    expect(getSystemActionErrorKey(new ApiError("x", 400, { code: "CRON_JOB_NOT_FOUND" }))).toBe("notFound");
    expect(getSystemActionErrorKey(new ApiError("x", 400, { error: { code: "CRON_ALERT_NOT_FOUND" } }))).toBe("notFound");
  });
});

describe("run helpers", () => {
  it("detects a request lost while the run goes on", () => {
    expect(isRunDetachedError(new ApiError("x", 504, null))).toBe(true);
    expect(isRunDetachedError(new ApiError("x", 500, null))).toBe(true);
    expect(isRunDetachedError(new ApiError("x", 500, { message: "real failure" }))).toBe(false);
    expect(isRunDetachedError(new Error("x"))).toBe(false);
  });

  it("treats an old running row as stale", () => {
    const now = Date.parse("2026-12-17T16:42:00Z");
    const fresh = new Date(now - 60_000).toISOString();
    const stale = new Date(now - STALE_RUNNING_THRESHOLD_MS - 1000).toISOString();
    expect(isRunningRecently({ status: "running", started_at: fresh }, now)).toBe(true);
    expect(isRunningRecently({ status: "running", started_at: stale }, now)).toBe(false);
    expect(isRunningRecently({ status: "completed", started_at: fresh }, now)).toBe(false);
    expect(isRunningRecently({ status: "running", started_at: "nope" }, now)).toBe(true);
    expect(isRunningRecently(null, now)).toBe(false);
  });
});
