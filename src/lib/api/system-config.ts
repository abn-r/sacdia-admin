import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

// ─── Types ────────────────────────────────────────────────────────────────────

/** Type as the API publishes it in `meta.type` (and, plainer, in `config_type`). */
export type SystemConfigMetaType =
  | "boolean"
  | "integer"
  | "enum"
  | "field_list"
  | "json"
  | "string";

export type SystemConfigTopic =
  | "investiture"
  | "reports"
  | "ranking"
  | "membership"
  | "finance"
  | "notifications";

export type SystemConfigReader = "cron" | "panel" | "app";

export type SystemConfigMeta = {
  type: SystemConfigMetaType | string;
  min?: number | null;
  max?: number | null;
  unit?: string | null;
  /** Allowed values of an `enum`; the API may send plain strings or `{ value }` objects. */
  options?: Array<string | { value: string; label?: string }> | null;
  topic?: SystemConfigTopic | string | null;
  impact?: "high" | "normal" | null;
  readers?: SystemConfigReader[] | null;
  /** True when no process reads the variable: changing it does nothing. */
  unread?: boolean | null;
  /** The variable is edited in another screen (`notifications`: Avisos automáticos). */
  ownedBy?: string | null;
};

export type SystemConfigLastChange = {
  at: string;
  actor_user_id?: string | null;
  actor_name?: string | null;
};

export type SystemConfig = {
  config_key: string;
  config_value: string;
  description?: string | null;
  /** What the API returns today (`config_type`). `value_type` is the name older code read. */
  config_type?: string | null;
  /** @deprecated The API never sent it; kept so old fixtures still type-check. */
  value_type?: string | null;
  updated_at?: string | null;
  meta?: SystemConfigMeta | null;
  last_change?: SystemConfigLastChange | null;
  /** Earlier changes (the history length); the history itself loads on demand. */
  change_count?: number | null;
};

export type SystemConfigHistoryEntry = {
  at: string;
  actor_user_id?: string | null;
  actor_name?: string | null;
  before: string | null;
  after: string | null;
};

// ─── Request payloads ─────────────────────────────────────────────────────────

export type UpdateSystemConfigPayload = {
  config_value: string;
};

export const SCORING_CATEGORY_MAX_POINTS_CAP_KEY =
  "scoring.category_max_points_cap";
export const DEFAULT_SCORING_CATEGORY_MAX_POINTS_CAP = 20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractList(payload: unknown): SystemConfig[] {
  if (Array.isArray(payload)) return payload as SystemConfig[];
  if (payload && typeof payload === "object" && "data" in payload) {
    const data = (payload as { data: unknown }).data;
    if (Array.isArray(data)) return data as SystemConfig[];
  }
  return [];
}

function parsePositiveInteger(value: string | null | undefined): number | null {
  if (value == null) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

// ─── API functions ────────────────────────────────────────────────────────────

/**
 * GET /api/v1/system-config
 * List all system configuration entries.
 */
export async function getSystemConfigs(): Promise<SystemConfig[]> {
  const res = await apiRequest<unknown>("/system-config");
  return extractList(res);
}

/**
 * GET /api/v1/system-config/:key/history
 * Changes of one variable, newest first. Client-side (opened from the history sheet).
 */
export async function getSystemConfigHistory(key: string): Promise<SystemConfigHistoryEntry[]> {
  const res = await apiRequestFromClient<unknown>(
    `/system-config/${encodeURIComponent(key)}/history`,
  );
  if (Array.isArray(res)) return res as SystemConfigHistoryEntry[];
  if (res && typeof res === "object" && "data" in res) {
    const data = (res as { data: unknown }).data;
    if (Array.isArray(data)) return data as SystemConfigHistoryEntry[];
  }
  return [];
}

/**
 * Resolve current scoring max points cap from system config.
 * Falls back to DEFAULT_SCORING_CATEGORY_MAX_POINTS_CAP when config
 * is missing, invalid or the request fails.
 */
export async function getScoringCategoryMaxPointsCap(): Promise<number> {
  try {
    const configs = await getSystemConfigs();
    const capRaw = configs.find(
      (item) => item.config_key === SCORING_CATEGORY_MAX_POINTS_CAP_KEY,
    )?.config_value;
    const parsed = parsePositiveInteger(capRaw);
    return parsed ?? DEFAULT_SCORING_CATEGORY_MAX_POINTS_CAP;
  } catch {
    return DEFAULT_SCORING_CATEGORY_MAX_POINTS_CAP;
  }
}

/**
 * PATCH /api/v1/system-config/:key
 * Update the value of a system config entry.
 * Client-side only (mutation).
 */
export async function updateSystemConfig(
  key: string,
  payload: UpdateSystemConfigPayload,
): Promise<unknown> {
  return apiRequestFromClient<unknown>(`/system-config/${key}`, {
    method: "PATCH",
    body: payload,
  });
}
