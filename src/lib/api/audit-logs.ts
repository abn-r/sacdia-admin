import { apiRequestFromClient } from "@/lib/api/client";

export type AuditAction = "CREATED" | "UPDATED" | "DELETED" | (string & {});

export type AuditActor = {
  user_id: string;
  name: string | null;
  paternal_last_name: string | null;
};

export type AuditKind = "changes" | "failed" | "sessions";
/** `null`: nothing was stored about where the action came from (server event with a person behind it). */
export type AuditClient = "panel" | "app" | "system" | "other" | null;
export type AuditCategory =
  | "access"
  | "permissions"
  | "people"
  | "family"
  | "clubs"
  | "activities"
  | "certificates"
  | "finance"
  | "system"
  | "other";

export type AuditActorKind =
  | "user"
  | "anonymous"
  | "system"
  | "guardian_acting"
  | "supervised_user"
  | "linked_device"
  | "released_user"
  | (string & {});

export type AdminAuditLogItem = {
  audit_log_id: string;
  entity_type: string;
  entity_id: string;
  action: AuditAction;
  result?: string;
  source?: "http" | "service" | string;
  summary: string | null;
  club_id?: number | null;
  correlation_id?: string | null;
  actor: AuditActor | null;
  created_at: string;
  /** Added by Auditoria V2; absent on an older backend. */
  actor_kind?: AuditActorKind;
  actor_role_name?: string | null;
  target?: AuditActor | null;
  on_behalf_of?: AuditActor | null;
  club?: { club_id: number; name: string } | null;
  category?: AuditCategory | (string & {});
  kind?: AuditKind;
  client?: AuditClient;
  status_code?: number | null;
  changes_count?: number;
  login_identifier?: string | null;
};

/** Totals without date limit; `null` when the pivot does not apply to the row. */
export type AuditPivotCounts = {
  actor: number | null;
  target: number | null;
  entity: number | null;
  ip: number | null;
  correlation: number | null;
};

export type AdminAuditLogDetail = AdminAuditLogItem & {
  changes?: Record<string, unknown> | null;
  request_context?: Record<string, unknown> | null;
  pivots?: AuditPivotCounts | null;
};

export type AdminAuditLogCounts = {
  changes: number;
  failed: number;
  sessions: number;
  all: number;
  /** Distinct actors, without anonymous or system. */
  people: number;
  /** Rows with status 403 or action AUTHORIZATION_DENIED. */
  denied: number;
  failed_logins_top: {
    user: AuditActor | null;
    login_identifier: string | null;
    count: number;
    last_success_at: string | null;
  } | null;
};

export type AdminAuditLogActors = {
  items: Array<AuditActor & { count: number }>;
  none_count: number;
};

export type AdminAuditLogPage = {
  items: AdminAuditLogItem[];
  next_cursor: string | null;
};

export type AdminAuditLogListQuery = {
  entity_type?: string;
  actor_user_id?: string;
  action?: string;
  result?: string;
  source?: string;
  club_id?: number;
  correlation_id?: string;
  from?: string;
  to?: string;
  limit?: number;
  cursor?: string | null;
  kind?: AuditKind | "all";
  category?: string;
  q?: string;
  target_user_id?: string;
  ip?: string;
  entity_id?: string;
};

/** Same filters as the list, minus kind, cursor and limit. */
export type AdminAuditLogCountsQuery = Omit<AdminAuditLogListQuery, "kind" | "cursor" | "limit">;

function unwrap<T>(payload: unknown): T {
  const wrapped = payload as { data?: T } | T;
  if (
    wrapped &&
    typeof wrapped === "object" &&
    "data" in (wrapped as Record<string, unknown>) &&
    (wrapped as { data?: T }).data
  ) {
    return (wrapped as { data: T }).data;
  }
  return wrapped as T;
}

function setCommonParams(params: URLSearchParams, opts: AdminAuditLogCountsQuery): void {
  if (opts.entity_type) params.set("entity_type", opts.entity_type);
  if (opts.entity_id) params.set("entity_id", opts.entity_id);
  if (opts.actor_user_id) params.set("actor_user_id", opts.actor_user_id);
  if (opts.target_user_id) params.set("target_user_id", opts.target_user_id);
  if (opts.action) params.set("action", opts.action);
  if (opts.result) params.set("result", opts.result);
  if (opts.source) params.set("source", opts.source);
  if (opts.category) params.set("category", opts.category);
  if (opts.club_id !== undefined) params.set("club_id", String(opts.club_id));
  if (opts.correlation_id) params.set("correlation_id", opts.correlation_id);
  if (opts.ip) params.set("ip", opts.ip);
  if (opts.q) params.set("q", opts.q);
  if (opts.from) params.set("from", opts.from);
  if (opts.to) params.set("to", opts.to);
}

export function buildAdminAuditLogsPath(
  opts: AdminAuditLogListQuery = {},
): string {
  const params = new URLSearchParams();
  setCommonParams(params, opts);
  if (opts.kind && opts.kind !== "all") params.set("kind", opts.kind);
  if (opts.limit) params.set("limit", String(opts.limit));
  if (opts.cursor) params.set("cursor", opts.cursor);
  const qs = params.toString();
  return `/admin/audit-logs${qs ? `?${qs}` : ""}`;
}

export function buildAdminAuditLogCountsPath(opts: AdminAuditLogCountsQuery = {}): string {
  const params = new URLSearchParams();
  setCommonParams(params, opts);
  const qs = params.toString();
  return `/admin/audit-logs/counts${qs ? `?${qs}` : ""}`;
}

export function buildAdminAuditLogActorsPath(opts: { from?: string; to?: string } = {}): string {
  const params = new URLSearchParams();
  if (opts.from) params.set("from", opts.from);
  if (opts.to) params.set("to", opts.to);
  const qs = params.toString();
  return `/admin/audit-logs/actors${qs ? `?${qs}` : ""}`;
}

export async function listAdminAuditLogs(
  opts: AdminAuditLogListQuery = {},
): Promise<AdminAuditLogPage> {
  const payload = await apiRequestFromClient<unknown>(
    buildAdminAuditLogsPath(opts),
  );
  return unwrap<AdminAuditLogPage>(payload);
}

export async function getAdminAuditLogCounts(
  opts: AdminAuditLogCountsQuery = {},
): Promise<AdminAuditLogCounts> {
  const payload = await apiRequestFromClient<unknown>(buildAdminAuditLogCountsPath(opts));
  return unwrap<AdminAuditLogCounts>(payload);
}

export async function listAdminAuditLogActors(
  opts: { from?: string; to?: string } = {},
): Promise<AdminAuditLogActors> {
  const payload = await apiRequestFromClient<unknown>(buildAdminAuditLogActorsPath(opts));
  return unwrap<AdminAuditLogActors>(payload);
}

export async function getAdminAuditLog(
  auditLogId: string,
): Promise<AdminAuditLogDetail> {
  const payload = await apiRequestFromClient<unknown>(
    `/admin/audit-logs/${encodeURIComponent(auditLogId)}`,
  );
  return unwrap<AdminAuditLogDetail>(payload);
}

export function formatAuditActorName(actor: AuditActor | null): string | null {
  if (!actor) return null;
  const parts = [actor.name, actor.paternal_last_name].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}
