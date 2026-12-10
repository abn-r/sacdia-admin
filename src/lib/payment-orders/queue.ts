import type {
  PaymentOrderQueueCounts,
  PaymentOrderQueueItem,
  PaymentOrderQueueServerTab,
} from "@/lib/api/field-payment-orders";
import { queueTiming, type QueueTiming } from "@/lib/review-queues/timing";

/** Tabs of the payment-orders screen, in display order. */
export const PAYMENT_ORDER_QUEUE_TABS = [
  "review",
  "waiting",
  "rejected",
  "all",
] as const;

export type PaymentOrderQueueTab = (typeof PAYMENT_ORDER_QUEUE_TABS)[number];

export const PAYMENT_ORDER_TAB_IDS = [
  ...PAYMENT_ORDER_QUEUE_TABS,
  "reassignments",
] as const;

export type PaymentOrderTabId = (typeof PAYMENT_ORDER_TAB_IDS)[number];

/** What the actor can load; `reassignments` is a history-only tab. */
export type PaymentOrderTabFlags = {
  orders: boolean;
  reassignments: boolean;
};

export function visiblePaymentOrderTabs(
  flags: PaymentOrderTabFlags,
): PaymentOrderTabId[] {
  return PAYMENT_ORDER_TAB_IDS.filter((id) =>
    id === "reassignments" ? flags.reassignments : flags.orders,
  );
}

export function isPaymentOrderTab(value: string): value is PaymentOrderTabId {
  return (PAYMENT_ORDER_TAB_IDS as readonly string[]).includes(value);
}

/**
 * A proof waiting this many days or more is marked in «Por revisar». It never
 * expires; the mark only tells the reviewer it has waited long enough.
 */
export const LONG_WAIT_DAYS = 7;

/** A rejected or unpaid order is marked when it expires within this many days. */
export const EXPIRY_MARK_DAYS = 3;

/** UI tab id -> `tab` query param of `GET /payment-orders/queue`. */
export const SERVER_TAB: Record<
  PaymentOrderQueueTab,
  PaymentOrderQueueServerTab
> = {
  review: "to_review",
  waiting: "awaiting_payment",
  rejected: "rejected",
  all: "all",
};

/** Tab counts of the server, keyed by UI tab id. */
export function countsByTab(
  counts: PaymentOrderQueueCounts,
): Record<PaymentOrderQueueTab, number> {
  return {
    review: counts.to_review,
    waiting: counts.awaiting_payment,
    rejected: counts.rejected,
    all: counts.all,
  };
}

export function isLongWait(days: number): boolean {
  return days >= LONG_WAIT_DAYS;
}

/**
 * How the time column reads for one row, in the vocabulary of the review-queue
 * kit: a proof under review waits (late from `LONG_WAIT_DAYS`, using the days
 * the server counted); an unpaid or rejected order counts down to its expiry.
 * Orders that wait on nobody (approved, cancelled, expired) have no timing.
 */
export function orderTiming(
  item: Pick<
    PaymentOrderQueueItem,
    | "status"
    | "waiting_days"
    | "waiting_since"
    | "expires_at"
    | "rejected_expires_at"
  >,
  now: number = Date.now(),
): QueueTiming | null {
  switch (item.status) {
    case "PROOF_SUBMITTED":
      return {
        kind: "age",
        days: item.waiting_days,
        late: isLongWait(item.waiting_days),
        slaDays: LONG_WAIT_DAYS,
      };
    case "ISSUED":
      return queueTiming(
        { sentAt: item.waiting_since, expiresAt: item.expires_at },
        { now },
      );
    case "PROOF_REJECTED":
      return item.rejected_expires_at
        ? queueTiming(
            {
              sentAt: item.waiting_since,
              expiresAt: item.rejected_expires_at,
            },
            { now },
          )
        : null;
    default:
      return null;
  }
}

/**
 * Whole days left until `expiresAt` (0 once it is due), the same way the
 * review-queue kit counts them. Null when the date is missing or invalid.
 */
export function daysUntil(
  expiresAt: string | null | undefined,
  now: number = Date.now(),
): number | null {
  if (!expiresAt) return null;
  const time = new Date(expiresAt).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.ceil((time - now) / 86_400_000));
}

/** Whole days a proof has waited since `since` (0 when missing or in the future). */
export function waitedDays(
  since: string | null | undefined,
  now: number = Date.now(),
): number | null {
  if (!since) return null;
  const time = new Date(since).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now - time) / 86_400_000));
}

/** Rows of the page that have waited `LONG_WAIT_DAYS` or more. */
export function countLongWaits(
  items: readonly Pick<PaymentOrderQueueItem, "status" | "waiting_days">[],
): number {
  return items.filter(
    (item) => item.status === "PROOF_SUBMITTED" && isLongWait(item.waiting_days),
  ).length;
}

export function paginate<T>(items: readonly T[], page: number, limit: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / limit));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * limit;
  return {
    page: current,
    totalPages,
    total: items.length,
    items: items.slice(start, start + limit),
  };
}
