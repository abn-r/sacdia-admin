import type {
  AutoSendRow,
  ManualSendRow,
  NotificationDaysWindow,
  NotificationDestFilter,
  NotificationOrigin,
  NotificationSendsDay,
  NotificationSendsQuery,
} from "@/lib/api/notifications";

/*
 * Pure helpers of «Envíos» (contract §5.1, §5.3). No React: the server page
 * reads the URL with them and the client view writes it back.
 */

export type NotificationTab = "sent" | "notices";

/** `?tab=categories` is the old name of «Avisos automáticos». */
export function parseNotificationTab(value: unknown): NotificationTab {
  return value === "notices" || value === "categories" ? "notices" : "sent";
}

export type SendsDestFilter = NotificationDestFilter | "any";

export type SendsFilters = {
  origin: NotificationOrigin;
  dest: SendsDestFilter;
  days: NotificationDaysWindow;
  q: string;
};

export const DEFAULT_SENDS_FILTERS: SendsFilters = { origin: "manual", dest: "any", days: 30, q: "" };

export const SENDS_DAY_STEP = 12;
export const SEARCH_MAX = 100;

const ORIGINS: readonly NotificationOrigin[] = ["manual", "all", "auto"];
const DESTS: readonly SendsDestFilter[] = ["any", "user", "territory_role", "all", "club_section"];
const DAYS: readonly NotificationDaysWindow[] = [7, 30, 90, 0];

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseSendsFilters(raw: RawParams | URLSearchParams): SendsFilters {
  const read = (key: string) =>
    raw instanceof URLSearchParams ? (raw.get(key) ?? undefined) : first(raw[key]);
  const origin = read("origin");
  const dest = read("dest");
  const days = Number(read("days"));
  const q = (read("q") ?? "").trim().slice(0, SEARCH_MAX);
  return {
    origin: ORIGINS.includes(origin as NotificationOrigin) ? (origin as NotificationOrigin) : "manual",
    dest: DESTS.includes(dest as SendsDestFilter) ? (dest as SendsDestFilter) : "any",
    days: read("days") !== undefined && DAYS.includes(days as NotificationDaysWindow)
      ? (days as NotificationDaysWindow)
      : DEFAULT_SENDS_FILTERS.days,
    q,
  };
}

/** Writes the filters that differ from the defaults; keeps any other param (tab, sheets). */
export function writeSendsFilters(params: URLSearchParams, filters: SendsFilters): URLSearchParams {
  const next = new URLSearchParams(params.toString());
  const set = (key: string, value: string | null) => (value === null ? next.delete(key) : next.set(key, value));
  set("origin", filters.origin === DEFAULT_SENDS_FILTERS.origin ? null : filters.origin);
  set("dest", filters.dest === "any" || filters.origin === "auto" ? null : filters.dest);
  set("days", filters.days === DEFAULT_SENDS_FILTERS.days ? null : String(filters.days));
  set("q", filters.q ? filters.q : null);
  return next;
}

export function sendsFiltersKey(filters: SendsFilters): string {
  return `${filters.origin}|${filters.origin === "auto" ? "any" : filters.dest}|${filters.days}|${filters.q}`;
}

export function hasActiveSendsFilters(filters: SendsFilters): boolean {
  return sendsFiltersKey(filters) !== sendsFiltersKey(DEFAULT_SENDS_FILTERS);
}

export function toSendsQuery(filters: SendsFilters, before?: string | null): NotificationSendsQuery {
  return {
    origin: filters.origin,
    ...(filters.origin !== "auto" && filters.dest !== "any" ? { dest: filters.dest } : {}),
    days: filters.days,
    ...(filters.q ? { q: filters.q } : {}),
    ...(before ? { before } : {}),
    day_count: SENDS_DAY_STEP,
  };
}

// ─── Sheets in the URL ───────────────────────────────────────────────────────

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** B1: sources may carry `-`, digits and more than one `:` (`insurance:deadline_reminder:d30`); a null source is `unknown`. */
const SOURCE_RE = /^(?:unknown|[a-z0-9_-]+(?::[a-z0-9_-]+)+)$/;

export function parseSendParam(value: unknown): number | null {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : null;
  if (!raw || !/^\d{1,10}$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}

export type AutoKey = { day: string; source: string };

/** `?auto=<YYYY-MM-DD>|<source>`, also the `group_key` of an automatic row. */
export function parseAutoKey(value: unknown): AutoKey | null {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : null;
  if (!raw) return null;
  const at = raw.indexOf("|");
  if (at < 0) return null;
  const day = raw.slice(0, at);
  const source = raw.slice(at + 1);
  return DAY_RE.test(day) && SOURCE_RE.test(source) && source.length <= 100 ? { day, source } : null;
}

export function autoKeyOf(key: AutoKey): string {
  return `${key.day}|${key.source}`;
}

export function parseNoticeParam(value: unknown): string | null {
  const raw = typeof value === "string" ? value : Array.isArray(value) ? value[0] : null;
  return raw && /^[a-z_]{1,40}$/.test(raw) ? raw : null;
}

// ─── Day groups ──────────────────────────────────────────────────────────────

export type SendsDayGroup = {
  day: string;
  manual: ManualSendRow[];
  auto: AutoSendRow[];
};

/** Manual sends of the day newest first, then the day's automatic notices (one foldable row). */
export function groupSendDays(days: readonly NotificationSendsDay[]): SendsDayGroup[] {
  const byDay = new Map<string, SendsDayGroup>();
  for (const { day, items } of days) {
    const group = byDay.get(day) ?? { day, manual: [], auto: [] };
    for (const item of items) {
      if (item.kind === "manual") group.manual.push(item);
      else group.auto.push(item);
    }
    byDay.set(day, group);
  }
  const groups = [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  for (const group of groups) {
    group.manual.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
    group.auto.sort((a, b) => b.people - a.people || a.source.localeCompare(b.source));
  }
  return groups;
}

/** Appends a further page of days, merging a day that was cut between two pages. */
export function mergeSendDays(
  current: readonly NotificationSendsDay[],
  more: readonly NotificationSendsDay[],
): NotificationSendsDay[] {
  const out = current.map((day) => ({ day: day.day, items: [...day.items] }));
  for (const day of more) {
    const existing = out.find((d) => d.day === day.day);
    if (existing) existing.items.push(...day.items);
    else out.push({ day: day.day, items: [...day.items] });
  }
  return out;
}

export function countRows(groups: readonly SendsDayGroup[]): { manual: number; auto: number } {
  return groups.reduce(
    (acc, group) => ({ manual: acc.manual + group.manual.length, auto: acc.auto + group.auto.length }),
    { manual: 0, auto: 0 },
  );
}

/** Sheet ids in list order: manual sends walk among themselves, automatic groups too. */
export function navigationOrder(groups: readonly SendsDayGroup[]): {
  manual: string[];
  auto: string[];
} {
  return {
    manual: groups.flatMap((group) => group.manual.map((row) => String(row.log_id))),
    auto: groups.flatMap((group) => group.auto.map((row) => row.group_key)),
  };
}
