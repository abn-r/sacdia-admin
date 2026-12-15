import type {
  NotificationDest,
  NotificationDestKind,
  NotificationTerritoryReads,
} from "@/lib/api/notifications";

/*
 * Pure display rules shared by the list, the sheets and the compose preview.
 * Text itself comes from next-intl; these decide which words and figures.
 */

/** «Día» of the contract: calendar day in America/Mexico_City. */
export const NOTIFICATIONS_TIME_ZONE = "America/Mexico_City";

/** Whole percent, 0 when nothing to divide. */
export function pctOf(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.round((Math.max(0, part) / total) * 100);
}

/** `YYYY-MM-DD` of an instant in the notifications time zone. */
export function dayKeyOf(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: NOTIFICATIONS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

export type DayRelation = "today" | "yesterday" | "other";

export function dayRelation(day: string, today: string): DayRelation {
  const diff = dayNumber(today) - dayNumber(day);
  return diff === 0 ? "today" : diff === 1 ? "yesterday" : "other";
}

/** «lunes 14 dic» (+ year when it is not the current one). */
export function formatDayName(day: string, locale: string, today: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "short",
  }).formatToParts(date);
  const get = (type: string) => (parts.find((part) => part.type === type)?.value ?? "").replace(/\.$/, "");
  const sameYear = today.slice(0, 4) === day.slice(0, 4);
  return `${get("weekday")} ${get("day")} ${get("month")}${sameYear ? "" : ` ${y}`}`;
}

export function capitalize(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}

/** «09:10» in the notifications time zone. */
export function formatTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    timeZone: NOTIFICATIONS_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/** «11 dic 2026, 10:00». */
export function formatDateTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    timeZone: NOTIFICATIONS_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/** «14 dic 2026». */
export function formatDay(day: string, locale: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12)));
}

// ─── Destination ─────────────────────────────────────────────────────────────

/** Which words describe a destination (the component maps each to a message). */
export type DestShort =
  | { form: "person"; name: string }
  | { form: "allSystem" }
  | { form: "allIn"; name: string }
  | {
      form: "territory";
      audience: NonNullable<NotificationDest["audience"]> | "membership";
      clubType: string | null;
      name: string;
    }
  | { form: "clubSection"; name: string };

export function destShort(dest: NotificationDest): DestShort {
  switch (dest.kind) {
    case "user":
      return { form: "person", name: dest.name };
    case "all":
      return dest.level === "system" || dest.path === "/" ? { form: "allSystem" } : { form: "allIn", name: dest.name };
    case "territory_role":
      return {
        form: "territory",
        audience: dest.audience ?? "membership",
        clubType: dest.club_type?.name ?? null,
        name: dest.name,
      };
    default:
      return { form: "clubSection", name: dest.name };
  }
}

/** The badge the app's inbox paints (`notification_type_badge.dart`). */
export type AppBadge =
  | "personal"
  | "announcement"
  | "club"
  | "field"
  | "agenda"
  | "achievement"
  | "review"
  | "date"
  | "system";

export function appBadgeFor(input: { source?: string | null; dest?: Pick<NotificationDest, "kind" | "level"> | null }): AppBadge {
  const source = input.source ?? "";
  if (source.startsWith("activities:")) return "agenda";
  if (/^(achievements|master_honors|units:member_of_month)/.test(source)) return "achievement";
  if (/^(validation|requests|membership_requests|investiture|club-enrollments):/.test(source)) return "review";
  if (/^(monthly_reports|finances|camporees):/.test(source)) return "date";
  if (source.startsWith("system_alert:")) return "system";
  const dest = input.dest;
  if (!dest || dest.kind === "user") return "personal";
  if (dest.kind === "all") return "announcement";
  return dest.level === "club" || dest.level === "club_section" || dest.kind === "club_section" ? "club" : "field";
}

export function destKindOf(dest: Pick<NotificationDest, "kind">): NotificationDestKind {
  return dest.kind;
}

// ─── Reads by territory ──────────────────────────────────────────────────────

/** Row of recipients with no home territory (B1: `level: "unattributed"`, `id: null`). */
export function isUnattributed(row: NotificationTerritoryReads): boolean {
  return row.id === null && row.level === "unattributed";
}

/** «Otros» aggregate after the top 6 (B1: `level: "others"`, `id: null`). */
export function isOthersRow(row: NotificationTerritoryReads): boolean {
  return row.id === null && row.level === "others";
}

/**
 * Reviewer resolution 6: hide «Lecturas por territorio» when «Sin territorio»
 * holds more than 30 % of the people of the send.
 */
export function shouldHideTerritoryReads(
  rows: readonly NotificationTerritoryReads[],
  people: number,
): boolean {
  if (rows.length === 0) return true;
  const unattributed = rows.filter(isUnattributed).reduce((sum, row) => sum + row.people, 0);
  return people > 0 && unattributed / people > 0.3;
}

/** Message key segment of a source: `activities:created` → `activities_created`. */
export function sourceMessageKey(source: string): string {
  return source.replace(/[^a-z0-9]+/gi, "_").toLowerCase();
}

/** Two-letter initials for a recipient avatar. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length === 1 ? words[0]!.slice(0, 2) : `${words[0]![0]}${words[1]![0]}`;
  return letters.toLocaleUpperCase();
}
