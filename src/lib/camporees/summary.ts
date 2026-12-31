import type { PendingApprovals } from "@/lib/api/camporees";
import type { CamporeePhase } from "@/lib/api/camporees";
import type { CamporeeTab } from "@/lib/camporees/groups";

function toAmount(amount: unknown): number {
  const n = typeof amount === "number" ? amount : Number(amount);
  return Number.isFinite(n) ? n : 0;
}

export type PendingItemKey =
  | "members"
  | "clubs"
  | "payments"
  | "eventsWithoutJudge";

export type PendingItem = {
  key: PendingItemKey;
  count: number;
  /** Sum for the payments item. */
  amount?: number;
  tab: CamporeeTab;
  view: string | null;
};

/** Events that score but have nobody assigned as a judge. */
export function countEventsWithoutJudge(
  events: Array<{ camporee_event_id: number; scoring_enabled?: boolean | null }>,
  assignmentsByEvent: Record<number, Array<{ active?: boolean | null }>>,
): number {
  return events.filter((event) => {
    if (!event.scoring_enabled) return false;
    const assignments = assignmentsByEvent[event.camporee_event_id] ?? [];
    return !assignments.some((assignment) => assignment.active !== false);
  }).length;
}

/**
 * What the summary says is missing. Only entries with something to do appear;
 * each one names the tab and view that resolves it.
 */
export function buildPendingItems(input: {
  pending: PendingApprovals;
  eventsWithoutJudge: number;
}): PendingItem[] {
  const items: PendingItem[] = [];
  const members = input.pending.members.length;
  const clubs = input.pending.clubs.length;
  const payments = input.pending.payments;
  if (members > 0) {
    items.push({ key: "members", count: members, tab: "inscripciones", view: "pending" });
  }
  if (clubs > 0) {
    items.push({ key: "clubs", count: clubs, tab: "inscripciones", view: "pending" });
  }
  if (payments.length > 0) {
    items.push({
      key: "payments",
      count: payments.length,
      amount: payments.reduce((sum, p) => sum + toAmount(p.amount), 0),
      tab: "inscripciones",
      view: "payments",
    });
  }
  if (input.eventsWithoutJudge > 0) {
    items.push({
      key: "eventsWithoutJudge",
      count: input.eventsWithoutJudge,
      tab: "puntuacion",
      view: null,
    });
  }
  return items;
}

export type DeadlineKey =
  | "club_registration_deadline"
  | "member_registration_deadline"
  | "payment_deadline"
  | "agenda_visible_from";

/** Deadlines that are set, in the order the form lists them. */
export function setDeadlines(camporee: {
  club_registration_deadline?: string | null;
  member_registration_deadline?: string | null;
  payment_deadline?: string | null;
  agenda_visible_from?: string | null;
}): Array<{ key: DeadlineKey; value: string }> {
  const keys: DeadlineKey[] = [
    "club_registration_deadline",
    "member_registration_deadline",
    "payment_deadline",
    "agenda_visible_from",
  ];
  return keys.flatMap((key) => {
    const value = camporee[key];
    return value ? [{ key, value }] : [];
  });
}

type EventLite = { camporee_event_id: number; scoring_enabled?: boolean | null };
type AssignmentLite = { active?: boolean | null; judge_role?: string | null; club_section_id?: number };
type TargetLite = { club_section_id: number };

/** Sections of an event that have an active primary judge. */
export function eventCoverage(
  event: EventLite,
  assignments: AssignmentLite[] | undefined,
  targets: TargetLite[] | undefined,
): { total: number; covered: number; gaps: number } {
  const primary = new Set(
    (assignments ?? [])
      .filter((a) => a.active !== false && (a.judge_role ?? "primary") === "primary")
      .map((a) => a.club_section_id),
  );
  if (!targets || targets.length === 0) {
    // Targets not loaded for this tab: all we know is whether anyone is assigned.
    const any = primary.size > 0 || (assignments ?? []).some((a) => a.active !== false);
    return { total: 0, covered: any ? 1 : 0, gaps: any ? 0 : 1 };
  }
  const covered = targets.filter((t) => primary.has(t.club_section_id)).length;
  return { total: targets.length, covered, gaps: targets.length - covered };
}

/** Scoring events whose sections are not all covered by a primary judge. */
export function countEventsWithJudgeGaps(
  events: EventLite[],
  assignmentsByEvent: Record<number, AssignmentLite[]>,
  targetsByEvent: Record<number, TargetLite[]>,
): number {
  return events.filter(
    (event) =>
      event.scoring_enabled &&
      eventCoverage(
        event,
        assignmentsByEvent[event.camporee_event_id],
        targetsByEvent[event.camporee_event_id],
      ).gaps > 0,
  ).length;
}

/** Orders waiting for a payment review. */
export function countOrdersToReview(orders: Array<{ status: string }> | null): number {
  return (orders ?? []).filter((o) => o.status === "PROOF_SUBMITTED").length;
}

export type TabCounts = Partial<Record<CamporeeTab, number>>;

/**
 * Counters on the tabs. Pending registrations stop mattering before the
 * registration opens and after the camporee ends; judge gaps only once the
 * sections are frozen; orders only for whoever can review them.
 */
export function buildTabCounts(input: {
  phase: CamporeePhase;
  pendingRegistrations: number;
  judgeGaps: number;
  ordersToReview: number;
  canReviewOrders: boolean;
}): TabCounts {
  const counts: TabCounts = {};
  if (input.phase !== "preparation" && input.phase !== "finished" && input.pendingRegistrations > 0) {
    counts.inscripciones = input.pendingRegistrations;
  }
  const frozen = input.phase === "registration_closed" || input.phase === "in_progress";
  if (frozen && input.judgeGaps > 0) counts.puntuacion = input.judgeGaps;
  if (input.canReviewOrders && input.ordersToReview > 0) counts.logistica = input.ordersToReview;
  return counts;
}

export type AhoraBlock =
  | "checklist"
  | "datos"
  | "pending"
  | "sections"
  | "dates"
  | "judges"
  | "agendaToday"
  | "standingsTop"
  | "progress"
  | "standings"
  | "orders";

/** What the Ahora tab shows in each column, per phase (the mockup's nowPanel). */
export function ahoraComposition(phase: CamporeePhase): {
  left: AhoraBlock[];
  right: AhoraBlock[];
} {
  switch (phase) {
    case "preparation":
      return { left: ["checklist"], right: ["datos"] };
    case "registration_open":
      return { left: ["pending", "sections"], right: ["dates"] };
    case "registration_closed":
      return { left: ["pending", "judges"], right: ["dates"] };
    case "in_progress":
      return { left: ["pending", "agendaToday"], right: ["standingsTop", "progress"] };
    case "finished":
      return { left: ["standings"], right: ["orders"] };
  }
}

function dayStamp(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Day of the camporee (1-based) that `today` falls on, or `null` outside it. */
export function dayNumberOn(start: string, end: string, today: string): number | null {
  const s = dayStamp(start);
  const e = dayStamp(end);
  const t = dayStamp(today);
  if (s == null || e == null || t == null || t < s || t > e) return null;
  return Math.round((t - s) / 86_400_000) + 1;
}

/** Days the camporee lasts (inclusive). */
export function totalDays(start: string, end: string): number {
  const s = dayStamp(start);
  const e = dayStamp(end);
  return s == null || e == null || e < s ? 0 : Math.round((e - s) / 86_400_000) + 1;
}

/** Plans with a payment still waiting to be paid. */
export function countUnpaidPlans(
  plans: Array<{ payments: Array<{ status: string }> }> | null,
): number {
  return (plans ?? []).filter((plan) => plan.payments.some((p) => p.status === "ISSUED")).length;
}
