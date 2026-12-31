/**
 * Pure rules of the «Constancias de consejería» screen: waiting days, validity
 * of an approval and the ecclesiastical year in force. Calendar dates travel as
 * `YYYY-MM-DD` and are compared as such, so the local offset never moves a day.
 * An instant is first read as a date in the browser's local calendar, the same
 * calendar `today` comes from.
 */
import {
  SERVICE_CREDENTIAL_EXPIRING_DAYS,
  SERVICE_CREDENTIAL_LATE_DAYS,
  type ServiceCredentialCurrentYear,
  type ServiceCredentialReviewItem,
  type ServiceCredentialValidity,
} from "@/lib/api/service-credentials";

const DAY_MS = 86_400_000;

function calendarMs(dateOnly: string): number {
  return Date.parse(`${dateOnly.slice(0, 10)}T00:00:00Z`);
}

/** Whole days a constancia has waited since it was sent (never negative). */
export function waitingDays(sentAt: string, now: number = Date.now()): number {
  const sent = new Date(sentAt).getTime();
  if (Number.isNaN(sent)) return 0;
  return Math.max(0, Math.floor((now - sent) / DAY_MS));
}

export function isLateWait(days: number): boolean {
  return days >= SERVICE_CREDENTIAL_LATE_DAYS;
}

/** Calendar days from `today` to `dateOnly` (negative when it already passed). */
export function daysUntil(dateOnly: string, today: string): number {
  return Math.round((calendarMs(dateOnly) - calendarMs(today)) / DAY_MS);
}

/** Local calendar date (YYYY-MM-DD) of an instant; a date-only string is kept. */
function localCalendarDate(dateOrInstant: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOrInstant)) return dateOrInstant;
  const instant = new Date(dateOrInstant);
  if (Number.isNaN(instant.getTime())) return dateOrInstant;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

/** Calendar days from a past `dateOnly` or instant to `today` (local calendar). */
export function daysAgo(dateOrInstant: string, today: string): number {
  return Math.max(0, Math.round((calendarMs(today) - calendarMs(localCalendarDate(dateOrInstant))) / DAY_MS));
}

export type ValidityState = {
  kind: ServiceCredentialValidity;
  /** Days to the end (expiring/valid) or since it ended (expired). */
  days: number;
  expiresAt: string | null;
};

/**
 * Validity of an approval. The backend's `validity` decides the kind; the
 * days come from `expires_at` (calendar date). Without `validity` (older API)
 * the kind is derived from the date.
 */
export function validityOf(item: Pick<ServiceCredentialReviewItem, "status" | "validity" | "expires_at">, today: string): ValidityState | null {
  if (item.status !== "APPROVED") return null;
  const expiresAt = item.expires_at ?? null;
  if (!expiresAt) return { kind: "none", days: 0, expiresAt: null };
  const left = daysUntil(expiresAt, today);
  const derived: ServiceCredentialValidity =
    left < 0 ? "expired" : left <= SERVICE_CREDENTIAL_EXPIRING_DAYS ? "expiring" : "valid";
  const kind = item.validity ?? derived;
  return { kind, days: kind === "expired" ? Math.abs(left) : Math.max(0, left), expiresAt };
}

export type CurrentYearState =
  | { kind: "missing" }
  | { kind: "open"; name: string; endsOn: string };

/** Ecclesiastical year in force (detail only): its end is the approval's expiry. */
export function currentYearState(currentYear: ServiceCredentialCurrentYear | null): CurrentYearState {
  if (!currentYear) return { kind: "missing" };
  return { kind: "open", name: currentYear.name, endsOn: currentYear.ends_on.slice(0, 10) };
}
