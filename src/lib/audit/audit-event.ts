/**
 * Pure helpers that turn an audit row into the words and groups the screen
 * shows. They return keys and plain values; the components translate.
 */

import type {
  AdminAuditLogDetail,
  AdminAuditLogItem,
  AuditActor,
  AuditClient,
} from "@/lib/api/audit-logs";
import { auditDayKey } from "@/lib/audit/audit-filters";
import {
  auditRawRoute,
  describeAuditRoute,
  genericAuditVerb,
  hasAuditEntityId,
  parseAuditRequest,
  type AuditGenericVerb,
  type AuditRouteInfo,
} from "@/lib/audit/describe-audit-route";

type Row = Pick<AdminAuditLogItem, "summary" | "action" | "entity_type" | "login_identifier"> &
  Partial<Pick<AdminAuditLogItem, "category">>;

export function auditPersonName(person: AuditActor | null | undefined): string | null {
  if (!person) return null;
  const parts = [person.name, person.paternal_last_name].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : null;
}

/** Two letters for the avatar: first letters of the first two words. */
export function auditInitials(name: string | null | undefined): string {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

// ── Old English summaries ────────────────────────────────────────────────────

/** The third item names the captured group; ids are never captured, so they never reach the screen. */
const LEGACY_SUMMARIES = [
  [/^Created role (.+)$/, "roleCreated", "name"],
  [/^Updated role (.+)$/, "roleUpdated", "name"],
  [/^Deactivated role (.+)$/, "roleDeactivated", "name"],
  [/^Reactivated role (.+)$/, "roleReactivated", "name"],
  [/^(?:Assigned|Synced) permissions (?:to|for) role (.+)$/, "rolePermissionsUpdated", "name"],
  [/^Removed permission \S+ from role \S+$/, "rolePermissionRemoved"],
  [/^Assigned direct permission \S+$/, "directPermissionAssigned"],
  [/^Reactivated direct permission \S+$/, "directPermissionReactivated"],
  [/^Removed direct permission \S+$/, "directPermissionRemoved"],
  [/^Assigned role (.+)$/, "roleAssigned", "name"],
  [/^Removed role (.+)$/, "roleRemoved", "name"],
  [/^Monthly report data captured$/, "reportCaptured"],
  [/^Monthly report (\d{4}-\d{2}) delivered late$/, "reportLate", "period"],
  [/^Manual run of cron job ([^:]+): .+$/, "jobRun", "name"],
  [/^Ecclesiastical year \S+ closed by the system$/, "yearClosed"],
  [/^Year-end notice .+$/, "yearEndNotice"],
  // These name the section, and the people, by id: the club goes under the sentence.
  [/^Sucesión de director en la sección \d+: .+$/, "directorChanged"],
  [/^Sucesión de director programada para la sección \d+$/, "directorPlanned"],
  [/^Sucesión de director reemplazada en la sección \d+$/, "directorPlanReplaced"],
  [/^Sucesión de director cancelada en la sección \d+$/, "directorPlanCancelled"],
  [/^Inscripción anual en sección \d+$/, "annualEnrollment"],
] as const;

/** «Asignado counselor: Ana Ruiz»: the API writes the role by its key. */
const POSITION_SUMMARY = /^(Asignado|Actualizado|Revocado) ([a-z][a-z_-]*): (.+)$/;
const POSITION_CHANGES = {
  Asignado: "assigned",
  Actualizado: "updated",
  Revocado: "revoked",
} as const;

export type AuditPositionChange = (typeof POSITION_CHANGES)[keyof typeof POSITION_CHANGES];

type LegacyKey = (typeof LEGACY_SUMMARIES)[number][1];

function legacySentence(summary: string): AuditSentence | null {
  const position = POSITION_SUMMARY.exec(summary);
  if (position) {
    const [, verb, role = "", person = ""] = position;
    return { kind: "position", change: POSITION_CHANGES[verb as keyof typeof POSITION_CHANGES], role, person };
  }
  for (const [pattern, key, group] of LEGACY_SUMMARIES) {
    const match = pattern.exec(summary);
    if (match) return { kind: "legacy", key, values: group ? { [group]: match[1] ?? "" } : {} };
  }
  return null;
}

// ── What happened ────────────────────────────────────────────────────────────

export type AuditSentence =
  | { kind: "loginFailed"; identifier: string | null }
  | { kind: "login" }
  | { kind: "logout" }
  | { kind: "route"; routeKey: AuditRouteInfo["routeKey"] }
  /** A route with no rule: «Creación en Clubes». `topic` is the row's category, null when it has none. */
  | { kind: "generic"; verb: AuditGenericVerb; topic: string | null }
  | { kind: "text"; text: string }
  /** A summary the API used to write in English; old rows keep it. */
  | { kind: "legacy"; key: LegacyKey; values: Record<string, string> }
  /** A club position given, changed or taken; `role` is the role key, to translate. */
  | { kind: "position"; change: AuditPositionChange; role: string; person: string }
  | { kind: "action"; action: string };

/** Route info of a row; the detail may add `request_context` when the summary is not a route. */
export function auditRouteOf(
  item: Pick<AdminAuditLogItem, "summary"> & Partial<Pick<AdminAuditLogDetail, "request_context">>,
): AuditRouteInfo | null {
  return describeAuditRoute({ summary: item.summary, request_context: item.request_context ?? null });
}

export function auditSentence(item: Row): AuditSentence {
  const action = item.action.toUpperCase();
  if (action === "LOGIN_FAILED") return { kind: "loginFailed", identifier: item.login_identifier ?? null };
  if (action === "LOGIN") return { kind: "login" };
  if (action === "LOGOUT") return { kind: "logout" };
  const route = describeAuditRoute({ summary: item.summary });
  if (route?.action === "LOGIN") return { kind: "login" };
  if (route?.action === "LOGOUT") return { kind: "logout" };
  if (route) return { kind: "route", routeKey: route.routeKey };
  const request = parseAuditRequest({ summary: item.summary });
  if (request) {
    const topic = item.category && item.category !== "other" ? item.category : null;
    return { kind: "generic", verb: genericAuditVerb(request), topic };
  }
  if (item.summary) return legacySentence(item.summary) ?? { kind: "text", text: item.summary };
  return { kind: "action", action: item.action };
}

/** «POST /evidence-review/honor/37/approve» for a row whose sentence is generic; null otherwise. */
export function auditGenericRawRoute(item: Row): string | null {
  if (auditSentence(item).kind !== "generic") return null;
  const request = parseAuditRequest({ summary: item.summary });
  return request ? auditRawRoute(request) : null;
}

/** True when a deletion only deactivated the record, so it can be reactivated. */
export function auditIsReactivable(item: Pick<AdminAuditLogItem, "summary" | "action">): boolean {
  return item.action === "DELETED" && describeAuditRoute({ summary: item.summary })?.softDelete === true;
}

export type AuditKnownCode = "200" | "201" | "400" | "401" | "403" | "404" | "409" | "500";
const KNOWN_CODES: ReadonlySet<string> = new Set(["200", "201", "400", "401", "403", "404", "409", "500"]);

/** Status code that has a plain-words translation (`code.<n>`), otherwise null. */
export function auditCodeWordKey(code: number | null | undefined): AuditKnownCode | null {
  return code !== null && code !== undefined && KNOWN_CODES.has(String(code)) ? (String(code) as AuditKnownCode) : null;
}

/**
 * Client-side mask for a login identifier. The API already sends it masked;
 * this only protects the screen if a plain address ever slips through:
 * first 4 letters of the local part (1 if it has 4 or fewer) + «•••» + domain.
 */
export function maskAuditIdentifier(identifier: string | null | undefined): string | null {
  if (!identifier) return null;
  if (identifier.includes("•")) return identifier;
  const at = identifier.lastIndexOf("@");
  if (at <= 0) return identifier;
  const local = identifier.slice(0, at);
  const domain = identifier.slice(at);
  const keep = local.length <= 4 ? 1 : 4;
  return `${local.slice(0, keep)}•••${domain}`;
}

// ── Who ──────────────────────────────────────────────────────────────────────

export type AuditActorSubline =
  | { kind: "guardianActing"; onBehalfOf: string | null }
  | { kind: "supervised" }
  | { kind: "system" }
  | { kind: "linkedDevice" }
  | { kind: "attempt" }
  | { kind: "nobody" }
  | { kind: "role"; role: string }
  | { kind: "none" };

export function auditActorSubline(
  item: Pick<AdminAuditLogItem, "actor" | "actor_kind" | "actor_role_name" | "on_behalf_of" | "action" | "login_identifier">,
): AuditActorSubline {
  switch (item.actor_kind) {
    case "guardian_acting":
      return { kind: "guardianActing", onBehalfOf: auditPersonName(item.on_behalf_of) };
    case "supervised_user":
      return { kind: "supervised" };
    case "system":
      return { kind: "system" };
    case "linked_device":
      return { kind: "linkedDevice" };
    default:
      break;
  }
  if (!item.actor) {
    return item.action.toUpperCase() === "LOGIN_FAILED" || item.login_identifier
      ? { kind: "attempt" }
      : { kind: "nobody" };
  }
  return item.actor_role_name ? { kind: "role", role: item.actor_role_name } : { kind: "none" };
}

export type AuditActorDisplay = { kind: "person"; name: string | null } | { kind: "system" } | { kind: "nobody" };

export function auditActorDisplay(item: Pick<AdminAuditLogItem, "actor" | "actor_kind">): AuditActorDisplay {
  if (item.actor_kind === "system" && !item.actor) return { kind: "system" };
  if (!item.actor) return { kind: "nobody" };
  return { kind: "person", name: auditPersonName(item.actor) };
}

// ── From where ───────────────────────────────────────────────────────────────

export type AuditUaSummary = {
  browser: string | null;
  os: string | null;
  /** App rows: «iPhone (iOS 18.1)», «Android 15». */
  device: string | null;
};

function browserOf(ua: string): string | null {
  if (/Edg(e|A|iOS)?\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/Firefox\/|FxiOS\//.test(ua)) return "Firefox";
  if (/Chrome\/|CriOS\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return null;
}

function osOf(ua: string): string | null {
  if (/Windows/.test(ua)) return "Windows";
  if (/Android/.test(ua)) return "Android";
  if (/iPhone|iPad|iPod|iOS/.test(ua)) return "iOS";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/Linux|X11/.test(ua)) return "Linux";
  return null;
}

/** Short reading of a user agent. Never returns the raw string. */
export function summarizeAuditUserAgent(ua: string | null | undefined): AuditUaSummary {
  if (!ua) return { browser: null, os: null, device: null };
  const app = /\(([^)]*)\)/.exec(ua)?.[1];
  const isApp = /^(SACDIA\/|Dart\/|sacdia-app)/i.test(ua);
  let device: string | null = null;
  if (isApp && app) {
    const bits = app.split(";").map((b) => b.trim()).filter(Boolean);
    const first = bits[0] ?? "";
    const rest = bits.slice(1).find((b) => /^(iOS|Android)/i.test(b));
    device = /^(iPhone|iPad)$/i.test(first) && rest ? `${first} (${rest})` : (rest ?? first) || null;
  }
  return { browser: isApp ? null : browserOf(ua), os: osOf(ua), device };
}

export type AuditClientLabel =
  | { kind: "panelFull"; browser: string; os: string }
  | { kind: "panelBrowser"; browser: string }
  | { kind: "panel" }
  | { kind: "appDevice"; device: string }
  | { kind: "app" }
  | { kind: "system" }
  | { kind: "unknown" }
  | { kind: "other" };

export function auditClientLabel(
  client: AuditClient | undefined,
  userAgent: string | null | undefined,
): AuditClientLabel {
  const ua = summarizeAuditUserAgent(userAgent);
  switch (client) {
    case "panel":
      if (ua.browser && ua.os) return { kind: "panelFull", browser: ua.browser, os: ua.os };
      if (ua.browser) return { kind: "panelBrowser", browser: ua.browser };
      return { kind: "panel" };
    case "app":
      return ua.device ? { kind: "appDevice", device: ua.device } : { kind: "app" };
    case "system":
      return { kind: "system" };
    case null:
      return { kind: "unknown" };
    default:
      return { kind: "other" };
  }
}

// ── Request context of the detail ────────────────────────────────────────────

export type AuditRequestFacts = {
  ip: string | null;
  userAgent: string | null;
  method: string | null;
  path: string | null;
  statusCode: number | null;
  durationMs: number | null;
};

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function auditRequestFacts(
  detail: Pick<AdminAuditLogDetail, "request_context" | "status_code"> | null | undefined,
): AuditRequestFacts {
  const ctx = detail?.request_context ?? {};
  return {
    ip: str(ctx.ip),
    userAgent: str(ctx.user_agent),
    method: str(ctx.method)?.toUpperCase() ?? null,
    path: str(ctx.path),
    statusCode: num(ctx.status_code) ?? detail?.status_code ?? null,
    durationMs: num(ctx.duration_ms),
  };
}

/** `entity_type · entity_id`; the id is left out when the row carries none. */
export function auditRecordLabel(item: Pick<AdminAuditLogItem, "entity_type" | "entity_id">): string {
  return hasAuditEntityId(item.entity_id) ? `${item.entity_type} · ${item.entity_id}` : item.entity_type;
}

// ── Grouping and counting ────────────────────────────────────────────────────

export type AuditDayGroup = { day: string; items: AdminAuditLogItem[]; failed: number };

/** Groups newest-first rows by calendar day (in `timeZone`), keeping their order. */
export function groupAuditByDay(items: readonly AdminAuditLogItem[], timeZone: string): AuditDayGroup[] {
  const groups: AuditDayGroup[] = [];
  for (const item of items) {
    const day = auditDayKey(item.created_at, timeZone);
    let group = groups[groups.length - 1];
    if (!group || group.day !== day) {
      group = { day, items: [], failed: 0 };
      groups.push(group);
    }
    group.items.push(item);
    if (item.result === "failed") group.failed += 1;
  }
  return groups;
}

/** A denied access: a 403 or an explicit AUTHORIZATION_DENIED. */
export function isAuditDenied(item: Pick<AdminAuditLogItem, "action" | "status_code">): boolean {
  return item.action === "AUTHORIZATION_DENIED" || item.status_code === 403;
}
