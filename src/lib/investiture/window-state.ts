import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";

/**
 * Pure logic of the investiture window: where "today" falls against the dates,
 * where the window sits on the ecclesiastical year bar, and whether a save
 * opens or closes the window right now. Dates are civil days ("YYYY-MM-DD").
 */

const CIVIL = /^\d{4}-\d{2}-\d{2}$/;

/** Civil part of an API date ("2026-10-01" or an ISO timestamp), or null. */
export function civilDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return CIVIL.test(day) ? day : null;
}

/** Today as a civil day in the SACDIA display zone (the Field zone is not published yet). */
export function todayCivil(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SACDIA_DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export type WindowPhase =
  | { kind: "unset" }
  | { kind: "before"; opensIn: number }
  | { kind: "open"; daysLeft: number }
  | { kind: "after" };

/** `daysLeft` is 0 on the last day. */
export function windowPhase(
  start: string | null,
  end: string | null,
  today: string,
): WindowPhase {
  if (!start || !end) return { kind: "unset" };
  if (today < start) return { kind: "before", opensIn: daysBetween(today, start) };
  if (today <= end) return { kind: "open", daysLeft: daysBetween(today, end) };
  return { kind: "after" };
}

export function isOpenToday(start: string | null, end: string | null, today: string): boolean {
  return windowPhase(start, end, today).kind === "open";
}

export type WindowTransition = "opens" | "closes" | null;

/** What saving `next` does to the window today compared with what is saved now. */
export function windowTransition(
  saved: { start: string | null; end: string | null },
  next: { start: string; end: string },
  today: string,
): WindowTransition {
  const was = isOpenToday(saved.start, saved.end, today);
  const will = isOpenToday(next.start, next.end, today);
  if (was === will) return null;
  return will ? "opens" : "closes";
}

export interface YearBar {
  /** Left edge and width of the window, in percent of the year. */
  windowLeft: number;
  windowWidth: number;
  /** Position of today, or null when today is outside the year. */
  todayLeft: number | null;
}

const clamp = (value: number) => Math.max(0, Math.min(100, value));

export function yearBar(
  year: { start: string; end: string },
  window: { start: string; end: string } | null,
  today: string,
): YearBar {
  const span = Date.parse(`${year.end}T00:00:00Z`) - Date.parse(`${year.start}T00:00:00Z`);
  const pct = (day: string) =>
    span <= 0 ? 0 : clamp(((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${year.start}T00:00:00Z`)) / span) * 100);
  const left = window ? pct(window.start) : 0;
  const right = window ? pct(window.end) : 0;
  return {
    windowLeft: left,
    windowWidth: window ? Math.max(1, right - left) : 0,
    todayLeft: today >= year.start && today <= year.end ? pct(today) : null,
  };
}

export type WindowDraftError = "required" | "outsideYear" | "startAfterEnd" | null;

export function windowDraftError(
  draft: { start: string; end: string },
  year: { start: string | null; end: string | null },
): WindowDraftError {
  if (!CIVIL.test(draft.start) || !CIVIL.test(draft.end)) return "required";
  for (const day of [draft.start, draft.end]) {
    if ((year.start && day < year.start) || (year.end && day > year.end)) return "outsideYear";
  }
  return draft.start > draft.end ? "startAfterEnd" : null;
}
