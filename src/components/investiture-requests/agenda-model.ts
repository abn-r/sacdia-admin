import type {
  InvestitureRequest,
  InvestitureRequestPerson,
  InvestitureRequestWindow,
} from "@/lib/api/investiture-requests";
import { parseIsoDateParts, todayInDisplayZone } from "@/lib/format-locale";

// Pure rules of the investiture list: which day a request belongs to, where
// the «Hoy» and «cierra la ventana» lines go, how the lead sentence counts.
// No React and no clock: the caller hands in `today` (a civil day).

export type RequestsTab = "pending" | "resolved";
export type ListView = "agenda" | "section";

export const VIEW_PARAM = "vista";
export const VIEW_STORAGE_KEY = "sacdia-investiture-requests-view";
const VIEW_URL_VALUE: Record<ListView, string> = { agenda: "agenda", section: "seccion" };

export function viewToParam(view: ListView): string {
  return VIEW_URL_VALUE[view];
}

function paramToView(value: string | null | undefined): ListView | null {
  if (value === "agenda") return "agenda";
  if (value === "seccion" || value === "section") return "section";
  return null;
}

/** `?vista=` wins, then what the person chose last time, then the agenda. */
export function resolveView(
  param: string | null | undefined,
  stored: string | null | undefined,
): ListView {
  return paramToView(param) ?? paramToView(stored) ?? "agenda";
}

// ─── Civil days ──────────────────────────────────────────────────────────────

/** "YYYY-MM-DD" of a date or an ISO instant's civil part; null when invalid. */
export function civilDay(value: string | null | undefined): string | null {
  const parts = parseIsoDateParts(value);
  if (!parts) return null;
  const pad = (n: number, size = 2) => String(n).padStart(size, "0");
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

function dayNumber(civil: string): number {
  const parts = parseIsoDateParts(civil);
  if (!parts) return Number.NaN;
  return Math.round(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/**
 * The civil day of an instant (`created_at`, `resolved_at`) in the panel's
 * display zone. `civilDay` reads the date prefix, which for a timestamp is the
 * UTC day: after 18:00 in Mexico City that is already tomorrow.
 */
export function instantDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return civilDay(value);
  return todayInDisplayZone(parsed);
}

/** Today's civil day in the panel's display zone, from the server clock. */
export function todayFromNow(nowIso: string): string {
  const parsed = new Date(nowIso);
  return todayInDisplayZone(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
}

/** Days the request has waited since it was presented (civil, never negative). */
export function daysSincePresented(createdAt: string | null | undefined, today: string): number | null {
  const created = instantDay(createdAt);
  if (!created) return null;
  return Math.max(0, daysBetween(created, today));
}

// ─── Requests ────────────────────────────────────────────────────────────────

export function pendingOf(request: InvestitureRequest): number {
  if (request.people.length > 0) {
    return request.people.filter((person) => person.status === "PENDING").length;
  }
  return request.pending_count ?? 0;
}

export function isOpenRequest(request: InvestitureRequest): boolean {
  return pendingOf(request) > 0;
}

function earliest(dates: Array<string | null>): string | null {
  const days = dates.filter((day): day is string => day !== null).sort();
  return days[0] ?? null;
}

/**
 * The day that places a request on the agenda: the nearest investiture among
 * the people still to decide, or the nearest of all of them once resolved.
 */
export function agendaDay(request: InvestitureRequest): string | null {
  const people = isOpenRequest(request)
    ? request.people.filter((person) => person.status === "PENDING")
    : request.people;
  return (
    earliest(people.map((person) => civilDay(person.investiture_date))) ??
    civilDay(request.earliest_investiture_date)
  );
}

export type PersonCounts = {
  total: number;
  pending: number;
  invested: number;
  rejected: number;
  system: number;
  removed: number;
  closedYear: number;
};

export function countPeople(request: InvestitureRequest): PersonCounts {
  const counts: PersonCounts = {
    total: request.people.length,
    pending: 0,
    invested: 0,
    rejected: 0,
    system: 0,
    removed: 0,
    closedYear: 0,
  };
  for (const person of request.people) {
    if (person.status === "PENDING") counts.pending += 1;
    else if (person.status === "INVESTED") counts.invested += 1;
    else if (person.status === "REJECTED_BY_PERSON") counts.rejected += 1;
    else if (person.status === "REJECTED_BY_SYSTEM") counts.system += 1;
    else if (person.status === "REMOVED") counts.removed += 1;
    else if (person.status === "CLOSED_YEAR") counts.closedYear += 1;
  }
  if (counts.total === 0) {
    counts.pending = request.pending_count ?? 0;
    counts.invested = request.invested_count ?? 0;
    counts.rejected = request.rejected_count ?? 0;
    counts.total = counts.pending + counts.invested + counts.rejected;
  }
  return counts;
}

export function clubSectionLabel(request: InvestitureRequest): string {
  return [request.club_name, request.section_name].filter(Boolean).join(" · ");
}

function byClub(a: InvestitureRequest, b: InvestitureRequest): number {
  return (
    (a.club_name ?? "").localeCompare(b.club_name ?? "", "es") ||
    (a.section_name ?? "").localeCompare(b.section_name ?? "", "es")
  );
}

/** Nearest investiture first; the one waiting longest first among equals. */
function byUrgency(a: InvestitureRequest, b: InvestitureRequest): number {
  const dayA = agendaDay(a) ?? "9999-12-31";
  const dayB = agendaDay(b) ?? "9999-12-31";
  if (dayA !== dayB) return dayA < dayB ? -1 : 1;
  return (a.created_at ?? "").localeCompare(b.created_at ?? "") || byClub(a, b);
}

export function splitByTab(requests: readonly InvestitureRequest[]): {
  pending: InvestitureRequest[];
  resolved: InvestitureRequest[];
} {
  return {
    pending: requests.filter(isOpenRequest),
    resolved: requests.filter((request) => !isOpenRequest(request)),
  };
}

/** Club, section, district, who presented and the people's names. Accent-blind. */
export function matchesRequest(request: InvestitureRequest, query: string): boolean {
  const needle = fold(query);
  if (!needle) return true;
  const haystack = fold(
    [
      request.club_name,
      request.section_name,
      request.district_name,
      request.created_by?.name,
      ...request.people.map((person) => person.user_name),
    ]
      .filter(Boolean)
      .join(" "),
  );
  return haystack.includes(needle);
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

// ─── Window ──────────────────────────────────────────────────────────────────

export type WindowStatus =
  | { kind: "open"; start: string | null; end: string | null; left: number | null }
  /** Open, and it closes within a week. */
  | { kind: "closing"; start: string | null; end: string | null; left: number }
  | { kind: "closed"; start: string | null; end: string | null }
  | { kind: "not_started"; start: string | null; end: string | null };

export const WINDOW_WARNING_DAYS = 7;

export function windowStatus(
  window: InvestitureRequestWindow | null | undefined,
  today: string,
): WindowStatus | null {
  if (!window) return null;
  const start = civilDay(window.start_date);
  const end = civilDay(window.end_date);
  if (window.state === "closed") return { kind: "closed", start, end };
  if (window.state === "not_started") return { kind: "not_started", start, end };
  const left = end ? Math.max(0, daysBetween(today, end)) : null;
  if (left !== null && left <= WINDOW_WARNING_DAYS) return { kind: "closing", start, end, left };
  return { kind: "open", start, end, left };
}

/** The window every request shares; null when there is none or they differ (several Fields). */
export function sharedWindow(
  requests: readonly InvestitureRequest[],
): InvestitureRequestWindow | null {
  let found: InvestitureRequestWindow | null = null;
  for (const request of requests) {
    const window = request.window;
    if (!window) continue;
    if (!found) {
      found = window;
      continue;
    }
    if (
      civilDay(found.start_date) !== civilDay(window.start_date) ||
      civilDay(found.end_date) !== civilDay(window.end_date) ||
      found.state !== window.state
    ) {
      return null;
    }
  }
  return found;
}

// ─── Agenda and sections ─────────────────────────────────────────────────────

export type AgendaDayGroup = {
  kind: "day";
  date: string;
  rows: InvestitureRequest[];
  /** People still to decide (pending tab) or all of them (resolved tab). */
  people: number;
  /** Days from today: negative = already past. */
  offset: number;
  /** Pending tab only: the day passed and people are still undecided. */
  overdue: boolean;
  /** Pending tab only: the day falls after the window closes. */
  afterWindow: boolean;
};
export type AgendaTodayLine = { kind: "today"; date: string };
export type AgendaWindowLine = { kind: "window"; date: string; closed: boolean };
export type AgendaItem = AgendaDayGroup | AgendaTodayLine | AgendaWindowLine;

function peopleOfGroup(rows: readonly InvestitureRequest[], tab: RequestsTab): number {
  return rows.reduce(
    (total, row) => total + (tab === "pending" ? pendingOf(row) : countPeople(row).total),
    0,
  );
}

/**
 * One header per real investiture day. In «Por decidir» the «Hoy» line sits
 * before today's group and the window line after the day the window ends.
 * «Resueltas» goes from the most recent day backwards, with no lines.
 */
export function buildAgenda(
  requests: readonly InvestitureRequest[],
  tab: RequestsTab,
  context: { today: string; window: WindowStatus | null },
): AgendaItem[] {
  const { today, window } = context;
  const byDay = new Map<string, InvestitureRequest[]>();
  for (const request of requests) {
    const day = agendaDay(request);
    if (!day) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), request]);
  }
  const days = [...byDay.keys()].sort();
  if (tab === "resolved") days.reverse();

  const groups: AgendaDayGroup[] = days.map((date) => {
    const rows = [...(byDay.get(date) ?? [])].sort(tab === "pending" ? byUrgency : byClub);
    const offset = daysBetween(today, date);
    return {
      kind: "day",
      date,
      rows,
      people: peopleOfGroup(rows, tab),
      offset,
      overdue: tab === "pending" && offset < 0,
      afterWindow: tab === "pending" && window !== null && window.end !== null && date > window.end,
    };
  });
  if (tab === "resolved") return groups;

  // Lines sit between the days by position: «Hoy» before today's group, the
  // window line after the day the window ends.
  const placed: Array<{ at: number; item: AgendaItem }> = groups.map((group) => ({
    at: dayNumber(group.date),
    item: group,
  }));
  placed.push({ at: dayNumber(today) - 0.5, item: { kind: "today", date: today } });
  if (window?.end) {
    placed.push({
      at: dayNumber(window.end) + 0.5,
      item: { kind: "window", date: window.end, closed: window.kind === "closed" },
    });
  }
  return placed.sort((a, b) => a.at - b.at).map((entry) => entry.item);
}

export type SectionGroup = {
  kind: "district";
  key: string;
  districtName: string;
  districtId: number | null;
  authorizers: InvestitureRequest["authorizers"];
  rows: InvestitureRequest[];
  people: number;
};

/** The V1 table: by district (alphabetical), clubs in order. */
export function buildSections(
  requests: readonly InvestitureRequest[],
  tab: RequestsTab,
): SectionGroup[] {
  const groups = new Map<string, SectionGroup>();
  for (const request of requests) {
    const key = request.district_id != null ? `d${request.district_id}` : `n${request.district_name ?? ""}`;
    const group = groups.get(key) ?? {
      kind: "district" as const,
      key,
      districtName: request.district_name ?? "",
      districtId: request.district_id ?? null,
      authorizers: request.authorizers,
      rows: [],
      people: 0,
    };
    group.rows.push(request);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => {
      const rows = [...group.rows].sort(byClub);
      return { ...group, rows, people: peopleOfGroup(rows, tab) };
    })
    .sort((a, b) => a.districtName.localeCompare(b.districtName, "es"));
}

/** Request ids in the order the list shows them (what j/k and next/previous walk). */
export function orderOf(items: ReadonlyArray<AgendaItem | SectionGroup>): string[] {
  return items.flatMap((item) =>
    item.kind === "day" || item.kind === "district" ? item.rows.map((row) => row.request_id) : [],
  );
}

// ─── The lead sentence ───────────────────────────────────────────────────────

export type Lead = {
  people: number;
  sections: number;
  /** Requests whose nearest investiture passed with people still undecided. */
  overdue: number;
  /** Requests presented this year (open and resolved). */
  presented: number;
};

export function buildLead(requests: readonly InvestitureRequest[], today: string): Lead {
  const open = requests.filter(isOpenRequest);
  return {
    people: open.reduce((total, request) => total + pendingOf(request), 0),
    sections: open.length,
    overdue: open.filter((request) => {
      const day = agendaDay(request);
      return day !== null && daysBetween(today, day) < 0;
    }).length,
    presented: requests.length,
  };
}

// ─── Order shared between the list and the detail ───────────────────────────

export type OrderEntry = { id: string; where: string; date: string | null; open: boolean };

export function toOrderEntries(items: readonly InvestitureRequest[]): OrderEntry[] {
  return items.map((request) => ({
    id: request.request_id,
    where: clubSectionLabel(request),
    date: agendaDay(request),
    open: isOpenRequest(request),
  }));
}

/** The next request still to decide after `currentId`, wrapping around; never the same one. */
export function nextToDecide(order: readonly OrderEntry[], currentId: string): OrderEntry | null {
  const index = order.findIndex((entry) => entry.id === currentId);
  const after = index < 0 ? [...order] : [...order.slice(index + 1), ...order.slice(0, index)];
  return after.find((entry) => entry.open && entry.id !== currentId) ?? null;
}

/** The order the list would give a fresh visit: the agenda of the tab the request is in. */
export function defaultOrder(
  requests: readonly InvestitureRequest[],
  tab: RequestsTab,
  context: { today: string; window: WindowStatus | null },
): OrderEntry[] {
  const rows = tab === "pending" ? requests.filter(isOpenRequest) : requests.filter((r) => !isOpenRequest(r));
  const ids = orderOf(buildAgenda(rows, tab, context));
  const byId = new Map(rows.map((request) => [request.request_id, request]));
  return toOrderEntries(ids.map((id) => byId.get(id)).filter((r): r is InvestitureRequest => Boolean(r)));
}

export function peopleStillToDecide(people: readonly InvestitureRequestPerson[]): number {
  return people.filter((person) => person.status === "PENDING").length;
}

// ─── Viewer ──────────────────────────────────────────────────────────────────

/** Who is looking: the Field (director / assistant), a district pastor, or anyone else (super-admin, union). */
export type ViewerKind = "field" | "pastor" | "other";

/** Names of the district's pastors, in order, without empty ones. */
export function pastorNames(request: InvestitureRequest): string[] {
  return (request.authorizers?.pastors ?? [])
    .map((pastor) => pastor.name?.trim() ?? "")
    .filter((name) => name.length > 0);
}

/** Summary of how many people each outcome has, for the «Resueltas» tab. */
export function resolvedParts(counts: PersonCounts): Array<{ key: "invested" | "rejected" | "system" | "removed" | "closedYear"; count: number }> {
  return [
    { key: "invested" as const, count: counts.invested },
    { key: "rejected" as const, count: counts.rejected },
    { key: "system" as const, count: counts.system },
    { key: "removed" as const, count: counts.removed },
    { key: "closedYear" as const, count: counts.closedYear },
  ].filter((part) => part.count > 0);
}
