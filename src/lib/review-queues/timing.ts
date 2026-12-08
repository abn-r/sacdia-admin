// Pure timing rules shared by every review queue (server pages and client components).

/** Review queues of the "Por atender" group. */
export type ReviewQueueKey =
  | "transfers"
  | "assignments"
  | "membership"
  | "clubEnrollments"
  | "honors"
  | "evidence"
  | "instructors"
  | "investitures"
  | "certificateImports"
  | "institutionalCertificates"
  | "certifications"
  | "serviceCredentials"
  | "evidenceFolders";

/**
 * Days before a pending item counts as late. Only queues with a real deadline
 * have one: requests (the admin's long wait), class/honor evidence (backend
 * `EVIDENCE_REVIEW_OVERDUE_DAYS`) and investitures (the admin's slow wait).
 */
export const QUEUE_SLA_DAYS: Readonly<Partial<Record<ReviewQueueKey, number>>> = {
  transfers: 14,
  assignments: 14,
  honors: 7,
  evidence: 7,
  investitures: 7,
};

/** An item that expires (membership) is late this many days before it does. */
export const EXPIRY_WARNING_DAYS = 3;

const DAY_MS = 86_400_000;

function time(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const value = new Date(iso).getTime();
  return Number.isNaN(value) ? null : value;
}

export type QueueTiming =
  /** Waiting since it was sent; `late` once past the queue's deadline. */
  | { kind: "age"; days: number; late: boolean; slaDays: number | null }
  /** Expires on its own (membership); `late` when it is about to. */
  | { kind: "expiry"; days: number; late: boolean; expiresAt: string }
  /** The sent date is missing or invalid. */
  | { kind: "unknown"; late: false };

export function queueTiming(
  item: { sentAt: string | null | undefined; expiresAt?: string | null },
  options: { slaDays?: number | null; now?: number } = {},
): QueueTiming {
  const now = options.now ?? Date.now();
  const expires = time(item.expiresAt);
  if (expires !== null && item.expiresAt) {
    const left = Math.max(0, Math.ceil((expires - now) / DAY_MS));
    return { kind: "expiry", days: left, late: left <= EXPIRY_WARNING_DAYS, expiresAt: item.expiresAt };
  }
  const sent = time(item.sentAt);
  if (sent === null) return { kind: "unknown", late: false };
  const days = Math.max(0, Math.floor((now - sent) / DAY_MS));
  const slaDays = options.slaDays ?? null;
  return { kind: "age", days, late: slaDays !== null && days >= slaDays, slaDays };
}

export type QueueSort = "old" | "due" | "new";
export const QUEUE_SORTS: readonly QueueSort[] = ["old", "due", "new"];

export function isQueueSort(value: string | null | undefined): value is QueueSort {
  return (QUEUE_SORTS as readonly string[]).includes(value ?? "");
}

/** Wait in days used to order rows: expiring items rank by how close they are to expiring. */
function urgency(timing: QueueTiming): number {
  if (timing.kind === "age") return timing.days;
  if (timing.kind === "expiry") return 10_000 - timing.days;
  return -1;
}

/**
 * Orders a copy of `rows`: `old` = longest waiting first (default), `due` =
 * late first, then longest waiting, `new` = most recent first. Stable for ties.
 */
export function sortQueueRows<T>(rows: readonly T[], sort: QueueSort, timingOf: (row: T) => QueueTiming): T[] {
  const ranked = rows.map((row, index) => ({ row, index, timing: timingOf(row) }));
  ranked.sort((a, b) => {
    let diff = 0;
    if (sort === "due") diff = Number(b.timing.late) - Number(a.timing.late) || urgency(b.timing) - urgency(a.timing);
    else if (sort === "new") diff = urgency(a.timing) - urgency(b.timing);
    else diff = urgency(b.timing) - urgency(a.timing);
    return diff || a.index - b.index;
  });
  return ranked.map((entry) => entry.row);
}

export function countLate<T>(rows: readonly T[], timingOf: (row: T) => QueueTiming): number {
  return rows.reduce((total, row) => total + (timingOf(row).late ? 1 : 0), 0);
}
