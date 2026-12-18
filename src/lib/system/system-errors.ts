import { ApiError } from "@/lib/api/client";

/** Reasons a write on Sistema (retry, run, resolve) can fail, each with its own sentence. */
export type SystemActionErrorKey = "notFound" | "forbidden" | "conflict" | "rateLimited" | "generic";

function extractErrorCode(error: ApiError): string | undefined {
  const payload = error.payload;
  if (!payload || typeof payload !== "object") return undefined;
  const root = payload as { code?: unknown; error?: { code?: unknown } };
  if (typeof root.code === "string" && root.code.trim()) return root.code;
  const nested = root.error?.code;
  if (typeof nested === "string" && nested.trim()) return nested;
  return undefined;
}

/**
 * Resolved by HTTP status and backend `code` only; the backend `message` /
 * `details` are never shown to the user.
 */
export function getSystemActionErrorKey(error: unknown): SystemActionErrorKey {
  if (!(error instanceof ApiError)) return "generic";
  const code = extractErrorCode(error);
  if (code === "CRON_JOB_NOT_FOUND" || code === "CRON_ALERT_NOT_FOUND") return "notFound";
  switch (error.status) {
    case 403:
      return "forbidden";
    case 404:
      return "notFound";
    case 409:
      return "conflict";
    case 429:
      return "rateLimited";
    default:
      return "generic";
  }
}

/** Delay before refreshing the runs after a request cut while the job keeps running. */
export const DETACHED_REFRESH_DELAY_MS = 15_000;

/**
 * True when the HTTP request was lost (network error, proxy/gateway timeout)
 * but the awaited run most likely keeps going on the server. A real 500 with a
 * response body is a genuine failure and is not covered here.
 */
export function isRunDetachedError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 408 || error.status === 502 || error.status === 504) return true;
  // The API client reports "no response at all" as status 500 with no payload.
  return error.status === 500 && error.payload == null;
}

/** A "running" row older than this is stale (the process died) and must not block a manual run. */
export const STALE_RUNNING_THRESHOLD_MS = 15 * 60 * 1000;

export function isRunningRecently(
  run: { status: string; started_at: string } | null | undefined,
  now: number,
): boolean {
  if (run?.status !== "running") return false;
  const startedAt = new Date(run.started_at).getTime();
  // Unparseable start: cannot prove it is stale, keep the safe (disabled) state.
  if (Number.isNaN(startedAt)) return true;
  return now - startedAt < STALE_RUNNING_THRESHOLD_MS;
}
