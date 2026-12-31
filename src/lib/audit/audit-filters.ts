/**
 * URL contract and server query of the audit screen (Auditoria V2).
 *
 * Everything the person sees (tab, period, filters, pivots) lives in the URL
 * so a view can be shared. Links from the first version of the screen
 * (`action`, `result`, `from`, `to`) keep working: `parseAuditFilters` maps
 * them to the new filters and `hasLegacyAuditParams` lets the screen rewrite
 * the URL once.
 */

import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import type {
  AdminAuditLogCountsQuery,
  AdminAuditLogListQuery,
  AuditCategory,
} from "@/lib/api/audit-logs";

export const AUDIT_TABS = ["changes", "failed", "sessions", "all"] as const;
export type AuditTab = (typeof AUDIT_TABS)[number];
export const DEFAULT_AUDIT_TAB: AuditTab = "changes";

export const AUDIT_PERIODS = ["today", "7d", "30d", "all"] as const;
export type AuditPeriod = (typeof AUDIT_PERIODS)[number];
export const DEFAULT_AUDIT_PERIOD: AuditPeriod = "7d";

export const AUDIT_CATEGORIES = [
  "access",
  "permissions",
  "people",
  "family",
  "clubs",
  "activities",
  "certificates",
  "finance",
  "system",
  "other",
] as const satisfies readonly AuditCategory[];

export type AuditFilters = {
  tab: AuditTab;
  period: AuditPeriod;
  /** `none` = events without a signed-in person, otherwise a user id. */
  who?: string;
  cat?: AuditCategory;
  club?: number;
  q?: string;
  /** Person the event is about (`target_user_id`). */
  about?: string;
  ip?: string;
  /** `entity_type:entity_id`, the history of one record. */
  entity?: string;
  corr?: string;
  /** `yyyy-mm-dd`: a single day, overrides the period. */
  day?: string;
  /** `yyyy-mm-dd`, inclusive. Only from old links; overrides the period. */
  from?: string;
  to?: string;
};

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function read(params: RawParams, key: string): string | undefined {
  const raw = params instanceof URLSearchParams ? (params.get(key) ?? undefined) : params[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const UUID_LIKE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY_KEYS = ["action", "result"] as const;

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | undefined {
  return value && (list as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** True when the URL still carries a parameter of the first version of the screen. */
export function hasLegacyAuditParams(params: RawParams): boolean {
  return LEGACY_KEYS.some((key) => read(params, key) !== undefined);
}

function legacyTab(params: RawParams): AuditTab | undefined {
  const result = read(params, "result");
  const action = read(params, "action");
  if (result === "failed" || action === "denied") return "failed";
  if (action === "login" || action === "logout") return "sessions";
  if (result === "succeeded" || action) return "changes";
  return undefined;
}

export function parseAuditFilters(params: RawParams): AuditFilters {
  const q = read(params, "q");
  const who = read(params, "who");
  const about = read(params, "about");
  const club = Number.parseInt(read(params, "club") ?? "", 10);
  const ip = read(params, "ip");
  const entity = read(params, "entity");
  const corr = read(params, "corr");
  const day = read(params, "day");
  const from = read(params, "from");
  const to = read(params, "to");
  const cat = oneOf(AUDIT_CATEGORIES, read(params, "cat"));
  const hasRange = Boolean((from && DATE_ONLY.test(from)) || (to && DATE_ONLY.test(to)));
  const explicitPeriod = oneOf(AUDIT_PERIODS, read(params, "period"));

  return {
    tab: oneOf(AUDIT_TABS, read(params, "tab")) ?? legacyTab(params) ?? DEFAULT_AUDIT_TAB,
    // An old link with a date range had no period: do not narrow it further.
    period: explicitPeriod ?? (hasRange ? "all" : DEFAULT_AUDIT_PERIOD),
    ...(who && (who === "none" || UUID_LIKE.test(who)) ? { who } : {}),
    ...(cat ? { cat } : {}),
    ...(Number.isInteger(club) && club > 0 ? { club } : {}),
    ...(q ? { q: q.slice(0, 100) } : {}),
    ...(about && UUID_LIKE.test(about) ? { about } : {}),
    ...(ip ? { ip: ip.slice(0, 64) } : {}),
    ...(entity && entity.includes(":") ? { entity: entity.slice(0, 160) } : {}),
    ...(corr ? { corr: corr.slice(0, 100) } : {}),
    ...(day && DATE_ONLY.test(day) ? { day } : {}),
    ...(from && DATE_ONLY.test(from) ? { from } : {}),
    ...(to && DATE_ONLY.test(to) ? { to } : {}),
  };
}

/** Query string (without `?`); defaults (tab Cambios, 7 days) are left out. */
export function auditFiltersToSearch(filters: AuditFilters): string {
  const qs = new URLSearchParams();
  if (filters.tab !== DEFAULT_AUDIT_TAB) qs.set("tab", filters.tab);
  // With an old-style range and no period the "all" period is implied by `from`/`to`.
  const rangeOnly = filters.period === "all" && (filters.from || filters.to);
  if (filters.period !== DEFAULT_AUDIT_PERIOD && !rangeOnly) qs.set("period", filters.period);
  if (filters.who) qs.set("who", filters.who);
  if (filters.cat) qs.set("cat", filters.cat);
  if (filters.club !== undefined) qs.set("club", String(filters.club));
  if (filters.q) qs.set("q", filters.q);
  if (filters.about) qs.set("about", filters.about);
  if (filters.ip) qs.set("ip", filters.ip);
  if (filters.entity) qs.set("entity", filters.entity);
  if (filters.corr) qs.set("corr", filters.corr);
  if (filters.day) qs.set("day", filters.day);
  if (filters.from) qs.set("from", filters.from);
  if (filters.to) qs.set("to", filters.to);
  return qs.toString();
}

/** Filters other than tab and period (what «Quitar filtros» clears). */
export function hasAuditNarrowing(filters: AuditFilters): boolean {
  return Boolean(
    filters.who ||
      filters.cat ||
      filters.club !== undefined ||
      filters.q ||
      filters.about ||
      filters.ip ||
      filters.entity ||
      filters.corr ||
      filters.day ||
      filters.from ||
      filters.to,
  );
}

export function clearAuditNarrowing(filters: AuditFilters): AuditFilters {
  return { tab: filters.tab, period: filters.period };
}

// ── Dates ────────────────────────────────────────────────────────────────────

/** Calendar day (`yyyy-mm-dd`) of an instant in a time zone. */
export function auditDayKey(value: Date | string, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

/** Whole days from `from` to `to` (both `yyyy-mm-dd`). */
export function auditDaysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Date range sent to the API: a day or an old range wins over the period. */
export function auditDateRange(
  filters: Pick<AuditFilters, "period" | "day" | "from" | "to">,
  today: string,
): { from?: string; to?: string } {
  if (filters.day) return { from: filters.day, to: filters.day };
  if (filters.from || filters.to) {
    return { ...(filters.from ? { from: filters.from } : {}), ...(filters.to ? { to: filters.to } : {}) };
  }
  switch (filters.period) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: shiftDay(today, -6), to: today };
    case "30d":
      return { from: shiftDay(today, -29), to: today };
    default:
      return {};
  }
}

/** Offset (minutes east of UTC) of `timeZone` at an instant. */
function zoneOffsetMinutes(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(instant));
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return Math.round((asUtc - Math.floor(instant / 1000) * 1000) / 60_000);
}

/**
 * First or last millisecond of a local calendar day as an ISO instant with the
 * zone's offset (`2026-12-17T23:59:59.999-06:00`). The API reads a bare
 * `yyyy-mm-dd` as a UTC day, which is not the day the person is looking at.
 */
export function auditDayBound(day: string, edge: "start" | "end", timeZone: string = SACDIA_DISPLAY_TIMEZONE): string {
  const time = edge === "start" ? "T00:00:00.000" : "T23:59:59.999";
  const naive = Date.parse(`${day}${time}Z`);
  // Two passes settle the offset when the day contains a DST change.
  let offset = zoneOffsetMinutes(naive, timeZone);
  offset = zoneOffsetMinutes(naive - offset * 60_000, timeZone);
  const abs = Math.abs(offset);
  const sign = offset < 0 ? "-" : "+";
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `${day}${time}${sign}${hh}:${mm}`;
}

/** The `from`/`to` days of a range as local day-edge instants. */
export function auditRangeBounds(
  range: { from?: string; to?: string },
  timeZone: string = SACDIA_DISPLAY_TIMEZONE,
): { from?: string; to?: string } {
  return {
    ...(range.from ? { from: auditDayBound(range.from, "start", timeZone) } : {}),
    ...(range.to ? { to: auditDayBound(range.to, "end", timeZone) } : {}),
  };
}

// ── Server queries ───────────────────────────────────────────────────────────

/** Filters the counts endpoint and the list share (everything but the tab). */
export function auditCountsQuery(
  filters: AuditFilters,
  today: string,
  timeZone: string = SACDIA_DISPLAY_TIMEZONE,
): AdminAuditLogCountsQuery {
  const query: AdminAuditLogCountsQuery = { ...auditRangeBounds(auditDateRange(filters, today), timeZone) };
  if (filters.who) query.actor_user_id = filters.who;
  if (filters.about) query.target_user_id = filters.about;
  if (filters.cat) query.category = filters.cat;
  if (filters.club !== undefined) query.club_id = filters.club;
  if (filters.q) query.q = filters.q;
  if (filters.ip) query.ip = filters.ip;
  if (filters.corr) query.correlation_id = filters.corr;
  if (filters.entity) {
    const at = filters.entity.indexOf(":");
    query.entity_type = filters.entity.slice(0, at);
    query.entity_id = filters.entity.slice(at + 1);
  }
  return query;
}

export function auditListQuery(
  filters: AuditFilters,
  today: string,
  page: { limit: number; cursor?: string | null },
): AdminAuditLogListQuery {
  return {
    ...auditCountsQuery(filters, today),
    ...(filters.tab !== "all" ? { kind: filters.tab } : {}),
    limit: page.limit,
    ...(page.cursor ? { cursor: page.cursor } : {}),
  };
}

// ── Pivots ───────────────────────────────────────────────────────────────────

export type AuditPivot =
  | { kind: "who"; value: string }
  | { kind: "about"; value: string }
  | { kind: "entity"; value: string }
  | { kind: "ip"; value: string }
  | { kind: "corr"; value: string };

/** «Seguir el rastro»: only that filter, on Todo and over all time. */
export function applyAuditPivot(pivot: AuditPivot): AuditFilters {
  const base: AuditFilters = { tab: "all", period: "all" };
  switch (pivot.kind) {
    case "who":
      return { ...base, who: pivot.value };
    case "about":
      return { ...base, about: pivot.value };
    case "entity":
      return { ...base, entity: pivot.value };
    case "ip":
      return { ...base, ip: pivot.value };
    case "corr":
      return { ...base, corr: pivot.value };
  }
}
