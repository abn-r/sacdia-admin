import type { Activity } from "@/lib/api/activities";
import { activityPhase } from "@/lib/activities/view";

/**
 * Pure numbers of the «Actividades» list (the summary field, the section
 * blocks, the calendar and the table). They mirror the approved mockup
 * (`stats()`, `status()`, `capRows()`): the same rows always give the same
 * figures in the three views.
 */

/** upcoming: not yet; today: happening; missing: past without a roll; taken: has its roll. */
export type ActivityStatus = "upcoming" | "today" | "missing" | "taken";

/** Rows shown per section block when every section is on screen. */
export const BLOCK_CAP = 6;
/** «Próximas» per block: three with every section, five with one in focus. */
export const UPCOMING_ALL = 3;
export const UPCOMING_FOCUS = 5;

export type SectionFigure = { present: number | null; expected: number | null };

/** Participating sections, owner first. */
export function sectionsOf(activity: Activity): number[] {
  if (activity.section_ids && activity.section_ids.length > 0) return activity.section_ids;
  return activity.club_section_id > 0 ? [activity.club_section_id] : [];
}

export function isJoint(activity: Activity): boolean {
  return sectionsOf(activity).length > 1;
}

export function takesPart(activity: Activity, sectionId: number): boolean {
  return sectionsOf(activity).includes(sectionId);
}

/** Whether the roll was ever taken (`[]` = taken, nobody came; null = never). */
export function rollTaken(activity: Activity): boolean {
  if (activity.section_attendance && activity.section_attendance.length > 0) {
    return activity.section_attendance.some((entry) => entry.present !== null);
  }
  return Array.isArray(activity.attendees);
}

export function activityStatus(activity: Activity, today: string): ActivityStatus {
  const phase = activityPhase(activity, today);
  if (phase !== "upcoming" && rollTaken(activity)) return "taken";
  return phase === "past" ? "missing" : phase;
}

/** That section's «asistentes de la sección»: present of expected. */
export function sectionFigure(activity: Activity, sectionId: number): SectionFigure {
  const entry = activity.section_attendance?.find((item) => item.club_section_id === sectionId);
  if (entry) return { present: entry.present, expected: entry.expected };
  return { present: null, expected: null };
}

/**
 * Attendance rate of a row: that section's share, or across its sections when
 * no section is in focus. Null when there is no roll or nobody was expected.
 */
export function attendanceRate(activity: Activity, sectionId: number | null): number | null {
  const sections = sectionId === null ? sectionsOf(activity) : [sectionId];
  let present = 0;
  let expected = 0;
  for (const id of sections) {
    const figure = sectionFigure(activity, id);
    if (figure.present === null || figure.expected === null || figure.expected <= 0) continue;
    present += figure.present;
    expected += figure.expected;
  }
  return expected > 0 ? Math.min(1, present / expected) : null;
}

export type BoardStats = {
  total: number;
  /** Already happened (past or today). */
  done: number;
  upcoming: number;
  taken: number;
  missing: number;
  /** Mean attendance over the rows with a roll and someone expected; null without any. */
  average: number | null;
  /** Rows that enter the mean. */
  averaged: number;
};

export function boardStats(rows: Activity[], sectionId: number | null, today: string): BoardStats {
  let done = 0;
  let taken = 0;
  let missing = 0;
  const rates: number[] = [];
  for (const row of rows) {
    if (activityPhase(row, today) !== "upcoming") done += 1;
    const status = activityStatus(row, today);
    if (status === "missing") missing += 1;
    if (status !== "taken") continue;
    taken += 1;
    const rate = attendanceRate(row, sectionId);
    if (rate !== null) rates.push(rate);
  }
  return {
    total: rows.length,
    done,
    upcoming: rows.length - done,
    taken,
    missing,
    average: rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : null,
    averaged: rates.length,
  };
}

/** Rows of one section (owner or joint participant). */
export function rowsOfSection(rows: Activity[], sectionId: number): Activity[] {
  return rows.filter((row) => takesPart(row, sectionId));
}

/** Rows of the visible sections; a coordinator sees only the ones they cover. */
export function rowsOfSections(rows: Activity[], sectionIds: number[]): Activity[] {
  const visible = new Set(sectionIds);
  return rows.filter((row) => sectionsOf(row).some((id) => visible.has(id)));
}

/** Lower case without accents, for search. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export type BoardFilters = {
  /** Activity type id, or null for every type. */
  typeId: number | null;
  query: string;
  missingOnly: boolean;
};

export const NO_FILTERS: BoardFilters = { typeId: null, query: "", missingOnly: false };

export function hasFilters(filters: BoardFilters): boolean {
  return filters.typeId !== null || filters.query.trim() !== "" || filters.missingOnly;
}

/** Type and search narrow the rows; «Falta pasar lista» keeps only the missing ones. */
export function filterRows(rows: Activity[], filters: BoardFilters, today: string): Activity[] {
  const query = fold(filters.query);
  return rows.filter((row) => {
    if (filters.typeId !== null && row.activity_type_id !== filters.typeId) return false;
    if (query && !fold(`${row.name} ${row.activity_place} ${row.description ?? ""}`).includes(query)) return false;
    if (filters.missingOnly && activityStatus(row, today) !== "missing") return false;
    return true;
  });
}

const sortKey = (row: Activity) => `${row.activity_date ?? ""} ${row.activity_time ?? ""}`;

export function byDate(a: Activity, b: Activity): number {
  return sortKey(a).localeCompare(sortKey(b)) || a.activity_id - b.activity_id;
}

/**
 * A block shows at most `cap` rows: every missing or today row first, then the
 * most recent past ones, then the upcoming; the rows keep their date order.
 */
export function capRows(rows: Activity[], today: string, cap = BLOCK_CAP): Activity[] {
  if (rows.length <= cap) return rows;
  const must = rows.filter((row) => {
    const status = activityStatus(row, today);
    return status === "missing" || status === "today";
  });
  const mustIds = new Set(must.map((row) => row.activity_id));
  const done = rows
    .filter((row) => !mustIds.has(row.activity_id) && activityPhase(row, today) === "past")
    .sort((a, b) => byDate(b, a));
  const soon = rows.filter((row) => !mustIds.has(row.activity_id) && activityPhase(row, today) === "upcoming");
  const keep = new Set(
    [...must, ...done, ...soon].slice(0, Math.max(cap, must.length)).map((row) => row.activity_id),
  );
  return rows.filter((row) => keep.has(row.activity_id));
}

/** Next activities of a section from today on (today's included), at most `count`. */
export function upcomingOf(rows: Activity[], sectionId: number, today: string, count: number): Activity[] {
  return rows
    .filter((row) => takesPart(row, sectionId) && activityPhase(row, today) !== "past")
    .sort(byDate)
    .slice(0, count);
}

/**
 * Sections whose figure a row shows: the focused one when it takes part, else
 * every participating section (a joint activity counts each section apart).
 */
export function figureSections(activity: Activity, focus: number | null): number[] {
  if (focus !== null && takesPart(activity, focus)) return [focus];
  return sectionsOf(activity);
}

export type ListSortKey = "fecha" | "nombre" | "asist";
export type ListSort = { key: ListSortKey; dir: 1 | -1 } | null;

/**
 * Next sort after a click on a header (mockup `fn-sort`): date toggles to most
 * recent first and back; name and attendance go ascending, descending, then back to date order.
 */
export function nextSort(current: ListSort, key: ListSortKey): ListSort {
  if (!current) return key === "fecha" ? { key, dir: -1 } : { key, dir: 1 };
  if (current.key !== key) return key === "fecha" ? null : { key, dir: 1 };
  if (current.dir === 1 && key !== "fecha") return { key, dir: -1 };
  return null;
}

/** Attendance rank: missing first, then today, then by rate, upcoming last. */
function attendanceRank(row: Activity, focus: number | null, today: string): number {
  const status = activityStatus(row, today);
  if (status === "missing") return -1;
  if (status === "today") return -0.5;
  if (status === "upcoming") return 2;
  const rates = figureSections(row, focus)
    .map((id) => attendanceRate(row, id))
    .filter((rate): rate is number => rate !== null);
  return rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : 0;
}

export function sortRows(rows: Activity[], sort: ListSort, focus: number | null, today: string, locale = "es"): Activity[] {
  if (!sort) return [...rows].sort(byDate);
  const collator = new Intl.Collator(locale);
  return [...rows].sort((a, b) => {
    let diff: number;
    if (sort.key === "nombre") diff = collator.compare(a.name, b.name);
    else if (sort.key === "asist") diff = attendanceRank(a, focus, today) - attendanceRank(b, focus, today);
    else diff = byDate(a, b);
    return diff !== 0 ? diff * sort.dir : byDate(a, b);
  });
}

/** Whether a row touches a calendar day (multi-day activities fill every day). */
export function occursOn(activity: Activity, day: string): boolean {
  const start = activity.activity_date;
  if (!start) return false;
  const end = activity.activity_end_date && activity.activity_end_date >= start ? activity.activity_end_date : start;
  return start <= day && day <= end;
}

/** Rows that touch a month (`YYYY-MM`). */
export function rowsInMonth(rows: Activity[], month: string): Activity[] {
  const first = `${month}-01`;
  const last = `${month}-31`;
  return rows.filter((row) => {
    const start = row.activity_date;
    if (!start) return false;
    const end = row.activity_end_date && row.activity_end_date >= start ? row.activity_end_date : start;
    return start <= last && end >= first;
  });
}

/** Rows that start in a month (`YYYY-MM`): the count on the calendar's month tabs. */
export function countStartingIn(rows: Activity[], month: string): number {
  return rows.filter((row) => row.activity_date?.startsWith(month)).length;
}
