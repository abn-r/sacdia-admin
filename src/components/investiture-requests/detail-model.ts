import type { InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { civilDay, daysBetween, instantDay } from "./agenda-model";

// Pure rules of the request detail: the class strip, what the people of a card
// share (so rows do not repeat it), who decided, and the window's true ratio.

// ─── Classes ─────────────────────────────────────────────────────────────────

/** Aventureros (AV-01…06), Conquistadores (CQ-01…06), Guías Mayores (GM-01…03); unknown last. */
export function classOrderKey(className: string | null | undefined): string {
  const src = resolveClassLogoSrc(null, className);
  const code = src ? /([A-Z]{2}-\d{2})\.png$/.exec(src)?.[1] : null;
  return code ?? `ZZ-${className ?? ""}`;
}

export type ClassGroup = { name: string | null; total: number; pending: number };

/** One entry per class present in the request, in class order. */
export function classGroups(people: readonly InvestitureRequestPerson[]): ClassGroup[] {
  const groups = new Map<string, ClassGroup>();
  for (const person of people) {
    const key = person.class_name ?? "";
    const group = groups.get(key) ?? { name: person.class_name, total: 0, pending: 0 };
    group.total += 1;
    if (person.status === "PENDING") group.pending += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => classOrderKey(a.name).localeCompare(classOrderKey(b.name)));
}

// ─── What a card's people share ──────────────────────────────────────────────

/** The one value every item has, or null when they differ (or there are fewer than `min`). */
export function sharedValue<T>(
  items: readonly T[],
  pick: (item: T) => string | null,
  min = 1,
): string | null {
  if (items.length < min) return null;
  const values = new Set(items.map(pick));
  if (values.size !== 1) return null;
  return [...values][0];
}

export type PendingSubline =
  | { kind: "one"; date: string; offset: number }
  | { kind: "many"; count: number };

/** «Por decidir»: the date they all share, or how many dates there are. */
export function pendingSubline(
  pending: readonly InvestitureRequestPerson[],
  today: string,
): PendingSubline | null {
  const dates = [...new Set(pending.map((person) => civilDay(person.investiture_date)))].filter(
    (day): day is string => day !== null,
  );
  if (dates.length === 0) return null;
  if (dates.length === 1) return { kind: "one", date: dates[0], offset: daysBetween(today, dates[0]) };
  return { kind: "many", count: dates.length };
}

export type DeciderKind = "you" | "person" | "somebody" | "system" | "removed" | "closedYear";
export type Decider = { kind: DeciderKind; name: string | null; day: string | null };

/** Who left the person's PENDING state, and when. */
export function deciderOf(person: InvestitureRequestPerson, viewerId: string | null): Decider {
  const day = instantDay(person.resolved_at ?? null);
  if (person.status === "REMOVED") return { kind: "removed", name: null, day };
  if (person.status === "CLOSED_YEAR") return { kind: "closedYear", name: null, day };
  if (person.resolved_by_kind === "system" || person.status === "REJECTED_BY_SYSTEM") {
    return { kind: "system", name: null, day };
  }
  if (viewerId && person.resolved_by_id === viewerId) return { kind: "you", name: null, day };
  if (person.resolved_by_name) return { kind: "person", name: person.resolved_by_name, day };
  return { kind: "somebody", name: null, day };
}

export function deciderKey(decider: Decider): string {
  return `${decider.kind}|${decider.name ?? ""}|${decider.day ?? ""}`;
}

export type ResolvedShared = {
  /** Every resolved person has this investiture date. */
  date: string | null;
  /** Every resolved person was decided by the same one on the same day. */
  decider: Decider | null;
};

/** What the «Ya resueltas» card says once in its header instead of in every row. */
export function resolvedShared(
  resolved: readonly InvestitureRequestPerson[],
  viewerId: string | null,
): ResolvedShared {
  const date = sharedValue(resolved, (person) => civilDay(person.investiture_date), 2);
  const deciders = resolved.map((person) => deciderOf(person, viewerId));
  const key = sharedValue(deciders, deciderKey, 2);
  return { date, decider: key === null ? null : deciders[0] };
}

// ─── Window ──────────────────────────────────────────────────────────────────

export type WindowMeter = {
  /** Days from the start to the end of the window. */
  total: number;
  /** Days gone since the start, never beyond `total`. */
  elapsed: number;
  /** elapsed / total, the true proportion. */
  ratio: number;
};

export function windowMeter(start: string, end: string, today: string): WindowMeter {
  const total = Math.max(0, daysBetween(start, end));
  const sinceStart = daysBetween(start, today);
  const elapsed = Math.min(total, Math.max(0, sinceStart));
  const ratio = total > 0 ? elapsed / total : sinceStart >= 0 ? 1 : 0;
  return { total, elapsed, ratio };
}
