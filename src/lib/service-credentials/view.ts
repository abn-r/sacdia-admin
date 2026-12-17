/**
 * Pure rules of the «Constancias de consejería» screen: waiting days, validity
 * of an approval and the dates of a vigencia preset. Calendar dates travel as
 * `YYYY-MM-DD` and are compared as such, so the local offset never moves a day.
 */
import {
  SERVICE_CREDENTIAL_EXPIRING_DAYS,
  SERVICE_CREDENTIAL_LATE_DAYS,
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

/** Calendar days from a past `dateOnly` or instant to `today`. */
export function daysAgo(dateOrInstant: string, today: string): number {
  return Math.max(0, Math.round((calendarMs(today) - calendarMs(dateOrInstant)) / DAY_MS));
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

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** `today` plus whole years, as a calendar date (29 Feb lands on 28 Feb). */
export function addYears(today: string, years: number): string {
  const [y = 0, m = 1, d = 1] = today.slice(0, 10).split("-").map(Number);
  const target = y + years;
  const last = new Date(Date.UTC(target, m, 0)).getUTCDate();
  return `${target}-${pad(m)}-${pad(Math.min(d, last))}`;
}

/** The calendar day after `today`: the first date a vigencia may have. */
export function dayAfter(today: string): string {
  return new Date(calendarMs(today) + DAY_MS).toISOString().slice(0, 10);
}

export type VigenciaChoice = "none" | "1" | "2" | "date";

/** `expires_at` to send: a date-only string, or undefined for «Sin vencimiento». */
export function vigenciaDate(choice: VigenciaChoice, custom: string, today: string): string | undefined {
  if (choice === "1" || choice === "2") return addYears(today, Number(choice));
  if (choice === "date") return custom || undefined;
  return undefined;
}
