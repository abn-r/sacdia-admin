import { todayInDisplayZone } from "@/lib/format-locale";
import {
  ENROLLMENT_STATUSES,
  isEnrollmentStatus,
  type EnrollmentStatus,
} from "@/lib/certifications/enrollment-status";

/**
 * Follow-up of the people enrolled in a certification (contract B1/B2 of
 * Certificaciones V2). The backend decides the situation and the dates; these
 * helpers read them, group the rows and say the ONE next step in data that the
 * components turn into words.
 */

// ─── Situations ──────────────────────────────────────────────────────────────

/** Same order as the backend and the approved mockup (`E.sit`): what waits on us first. */
export const SITUATIONS = ["revision", "participante", "parado", "avanzando", "cerrado"] as const;
export type EnrollmentSituation = (typeof SITUATIONS)[number];

export function isSituation(value: unknown): value is EnrollmentSituation {
  return typeof value === "string" && (SITUATIONS as readonly string[]).includes(value);
}

/** Days without movement after which an open enrollment is «Sin movimiento». */
export const STALE_DAYS = 30;
/** A review waiting this many days or more is marked late. */
export const LATE_DAYS = 10;

/** States from which the panel can withdraw a person (B4). */
export const WITHDRAWABLE_STATUSES: readonly EnrollmentStatus[] = [
  "ENROLLED",
  "IN_PROGRESS",
  "READY_FOR_CLOSEOUT",
  "CHANGES_REQUESTED",
];

// ─── Types ───────────────────────────────────────────────────────────────────

export type RequirementStatus = "NOT_STARTED" | "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED";
export const REQUIREMENT_STATUSES: readonly RequirementStatus[] = [
  "NOT_STARTED",
  "DRAFT",
  "SUBMITTED",
  "CHANGES_REQUESTED",
  "APPROVED",
];

export function toRequirementStatus(value: unknown): RequirementStatus {
  return typeof value === "string" && (REQUIREMENT_STATUSES as readonly string[]).includes(value)
    ? (value as RequirementStatus)
    : "NOT_STARTED";
}

export type RequirementSummary = {
  total: number;
  approved: number;
  submitted: number;
  changes_requested: number;
  draft: number;
  not_started: number;
};

export type LocalFieldRef = { local_field_id: number; name: string };

export type CertificationEnrollmentRow = {
  enrollment_id: number;
  user_id: string;
  name: string;
  paternal_last_name: string | null;
  maternal_last_name: string | null;
  club_name: string | null;
  section_name: string | null;
  /** Club type name, for the section logo. */
  club_type: string | null;
  local_field: LocalFieldRef | null;
  status: EnrollmentStatus;
  progress_percent: number;
  enrollment_date: string | null;
  version_number: number | null;
  /** Required requirements of the enrollment's version only. */
  summary: RequirementSummary;
  submitted_requirements: { section_id: number; name: string; submitted_at: string | null }[];
  changes_requested_requirements: { section_id: number; name: string; reviewed_at: string | null }[];
  next_requirement: {
    section_id: number;
    name: string;
    status: RequirementStatus;
    draft_saved_at: string | null;
  } | null;
  situation: EnrollmentSituation;
  waiting_since: string | null;
  last_activity_at: string | null;
  ready_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  certified_at: string | null;
  expires_at: string | null;
  withdrawn_at: string | null;
};

export type EnrollmentCounts = {
  total: number;
  by_situation: Record<EnrollmentSituation, number>;
  by_status: Record<EnrollmentStatus, number>;
};

export type EnrollmentScopeType = "ALL" | "DIVISION" | "UNION" | "LOCAL_FIELD" | "NONE";

export type EnrollmentScope = {
  type: EnrollmentScopeType;
  local_fields: LocalFieldRef[];
};

export type CertificationEnrollmentsPage = {
  items: CertificationEnrollmentRow[];
  total: number;
  page: number;
  limit: number;
  counts: EnrollmentCounts;
  scope: EnrollmentScope;
};

export type RequirementSectionStats = {
  section_id: number;
  module_id: number;
  approved: number;
  submitted: number;
  changes_requested: number;
  draft: number;
  not_started: number;
};

export type RequirementModuleStats = {
  module_id: number;
  /** Enrollments with every required active requirement of the module APPROVED. */
  complete: number;
};

export type RequirementStats = {
  version_id: number | null;
  /** Active, not closed enrollments of the published version in scope. */
  enrollments: number;
  sections: RequirementSectionStats[];
  /** Per-module complete counts; null when the backend does not send them (unknown, not zero). */
  modules: RequirementModuleStats[] | null;
};

// ─── Normalizers ─────────────────────────────────────────────────────────────

type AnyRecord = Record<string, unknown>;

function record(value: unknown): AnyRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as AnyRecord) : {};
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function int(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function count(value: unknown): number {
  return Math.max(0, int(value, 0));
}

function positiveOrNull(value: unknown): number | null {
  const parsed = int(value, 0);
  return parsed > 0 ? parsed : null;
}

/** `{ data: {...} }` or the bare data. */
function unwrap(payload: unknown): AnyRecord {
  const root = record(payload);
  return root.data && typeof root.data === "object" && !Array.isArray(root.data) ? (root.data as AnyRecord) : root;
}

function list(value: unknown): AnyRecord[] {
  return Array.isArray(value) ? value.map(record) : [];
}

function localField(value: unknown): LocalFieldRef | null {
  const raw = record(value);
  const id = positiveOrNull(raw.local_field_id);
  const name = text(raw.name);
  return id && name ? { local_field_id: id, name } : null;
}

function clubType(value: unknown): string | null {
  if (typeof value === "string") return text(value);
  const raw = record(value);
  return text(raw.name) ?? text(raw.slug);
}

function summaryOf(value: unknown): RequirementSummary {
  const raw = record(value);
  return {
    total: count(raw.total),
    approved: count(raw.approved),
    submitted: count(raw.submitted),
    changes_requested: count(raw.changes_requested),
    draft: count(raw.draft),
    not_started: count(raw.not_started),
  };
}

function emptyBySituation(): Record<EnrollmentSituation, number> {
  return { revision: 0, participante: 0, parado: 0, avanzando: 0, cerrado: 0 };
}

function emptyByStatus(): Record<EnrollmentStatus, number> {
  return Object.fromEntries(ENROLLMENT_STATUSES.map((status) => [status, 0])) as Record<EnrollmentStatus, number>;
}

function countsOf(value: unknown, items: CertificationEnrollmentRow[]): EnrollmentCounts {
  const raw = record(value);
  if (Object.keys(raw).length === 0) {
    // Older backend without `counts`: derive them from the rows.
    const counts: EnrollmentCounts = { total: items.length, by_situation: emptyBySituation(), by_status: emptyByStatus() };
    for (const item of items) {
      counts.by_situation[item.situation] += 1;
      counts.by_status[item.status] += 1;
    }
    return counts;
  }
  const bySituation = emptyBySituation();
  const rawSituation = record(raw.by_situation);
  for (const key of SITUATIONS) bySituation[key] = count(rawSituation[key]);
  const byStatus = emptyByStatus();
  const rawStatus = record(raw.by_status);
  for (const key of ENROLLMENT_STATUSES) byStatus[key] = count(rawStatus[key]);
  return { total: count(raw.total), by_situation: bySituation, by_status: byStatus };
}

function scopeOf(value: unknown): EnrollmentScope {
  const raw = record(value);
  const type = text(raw.type);
  const known: EnrollmentScopeType[] = ["ALL", "DIVISION", "UNION", "LOCAL_FIELD", "NONE"];
  return {
    type: type && (known as string[]).includes(type) ? (type as EnrollmentScopeType) : "LOCAL_FIELD",
    local_fields: list(raw.local_fields).flatMap((entry) => {
      const field = localField(entry);
      return field ? [field] : [];
    }),
  };
}

function rowOf(entry: AnyRecord): CertificationEnrollmentRow | null {
  const userId = text(entry.user_id);
  if (!userId) return null;
  const status = text(entry.status);
  const situation = isSituation(entry.situation) ? entry.situation : "avanzando";
  const next = record(entry.next_requirement);
  const nextId = positiveOrNull(next.section_id);
  return {
    enrollment_id: int(entry.enrollment_id, 0),
    user_id: userId,
    name: text(entry.name) ?? "",
    paternal_last_name: text(entry.paternal_last_name),
    maternal_last_name: text(entry.maternal_last_name),
    club_name: text(entry.club_name),
    section_name: text(entry.section_name),
    club_type: clubType(entry.club_type),
    local_field: localField(entry.local_field),
    status: status && isEnrollmentStatus(status) ? status : "ENROLLED",
    progress_percent: Math.min(100, Math.max(0, int(entry.progress_percent, 0))),
    enrollment_date: text(entry.enrollment_date),
    version_number: positiveOrNull(entry.version_number),
    summary: summaryOf(entry.summary),
    submitted_requirements: list(entry.submitted_requirements).map((req) => ({
      section_id: int(req.section_id, 0),
      name: text(req.name) ?? "",
      submitted_at: text(req.submitted_at),
    })),
    changes_requested_requirements: list(entry.changes_requested_requirements).map((req) => ({
      section_id: int(req.section_id, 0),
      name: text(req.name) ?? "",
      reviewed_at: text(req.reviewed_at),
    })),
    next_requirement: nextId
      ? {
          section_id: nextId,
          name: text(next.name) ?? "",
          status: toRequirementStatus(next.status),
          draft_saved_at: text(next.draft_saved_at),
        }
      : null,
    situation,
    waiting_since: text(entry.waiting_since),
    last_activity_at: text(entry.last_activity_at),
    ready_at: text(entry.ready_at),
    submitted_at: text(entry.submitted_at),
    approved_at: text(entry.approved_at),
    certified_at: text(entry.certified_at),
    expires_at: text(entry.expires_at),
    withdrawn_at: text(entry.withdrawn_at),
  };
}

/** Reads the B1 envelope (`{ status, data: { items, total, page, limit, counts, scope } }`). */
export function normalizeCertificationEnrollmentsPage(
  payload: unknown,
  fallback: { page: number; limit: number } = { page: 1, limit: 500 },
): CertificationEnrollmentsPage {
  const data = unwrap(payload);
  const items = list(data.items).flatMap((entry) => {
    const row = rowOf(entry);
    return row ? [row] : [];
  });
  return {
    items,
    total: Math.max(0, int(data.total, items.length)),
    page: Math.max(1, int(data.page, fallback.page)),
    limit: Math.max(1, int(data.limit, fallback.limit)),
    counts: countsOf(data.counts, items),
    scope: scopeOf(data.scope),
  };
}

/** Reads B2 (`{ version_id, enrollments, sections: [...], modules: [...] }`). */
export function normalizeRequirementStats(payload: unknown): RequirementStats {
  const data = unwrap(payload);
  return {
    version_id: positiveOrNull(data.version_id),
    enrollments: count(data.enrollments),
    sections: list(data.sections).flatMap((entry) => {
      const sectionId = positiveOrNull(entry.section_id);
      if (!sectionId) return [];
      return [
        {
          section_id: sectionId,
          module_id: int(entry.module_id, 0),
          approved: count(entry.approved),
          submitted: count(entry.submitted),
          changes_requested: count(entry.changes_requested),
          draft: count(entry.draft),
          not_started: count(entry.not_started),
        },
      ];
    }),
    modules: Array.isArray(data.modules)
      ? list(data.modules).flatMap((entry) => {
          const moduleId = positiveOrNull(entry.module_id);
          return moduleId ? [{ module_id: moduleId, complete: count(entry.complete) }] : [];
        })
      : null,
  };
}

// ─── Names and dates ─────────────────────────────────────────────────────────

/** "Name Paternal Maternal", skipping empty parts. */
export function enrollmentFullName(row: Pick<CertificationEnrollmentRow, "name" | "paternal_last_name" | "maternal_last_name">): string {
  return [row.name, row.paternal_last_name, row.maternal_last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ");
}

const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar day (`YYYY-MM-DD`) of an ISO value in the display zone; null when unreadable. */
export function dayOf(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (CALENDAR_DAY.test(trimmed)) return trimmed;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : todayInDisplayZone(date);
}

/** Whole days from `from` to `to` (both calendar days). */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/** Days since a moment, never negative; null when the date is unknown. */
export function daysSince(value: string | null | undefined, today: string): number | null {
  const day = dayOf(value);
  return day === null ? null : Math.max(0, daysBetween(day, today));
}

/** Since when the current thing waits (backend `waiting_since`, then the last movement). */
export function waitingSince(row: CertificationEnrollmentRow): string | null {
  return row.waiting_since ?? row.last_activity_at ?? row.enrollment_date;
}

export function waitDays(row: CertificationEnrollmentRow, today: string): number {
  return daysSince(waitingSince(row), today) ?? 0;
}

export function idleDays(row: CertificationEnrollmentRow, today: string): number {
  return daysSince(row.last_activity_at ?? row.enrollment_date, today) ?? 0;
}

/** A review that has waited `LATE_DAYS` or more. */
export function isLate(row: CertificationEnrollmentRow, today: string): boolean {
  return row.situation === "revision" && waitDays(row, today) >= LATE_DAYS;
}

/** The date a closed enrollment ended (certified, withdrawn, expired), or its last movement. */
export function closedOn(row: CertificationEnrollmentRow): string | null {
  switch (row.status) {
    case "CERTIFIED":
      return row.certified_at ?? row.last_activity_at;
    case "WITHDRAWN":
      return row.withdrawn_at ?? row.last_activity_at;
    case "EXPIRED":
      return row.expires_at ?? row.last_activity_at;
    default:
      return row.last_activity_at;
  }
}

// ─── Figures and grouping ────────────────────────────────────────────────────

/** The five figures of the summary field; each one filters the list. */
export const FIGURES = ["revision", "participante", "parado", "ready", "certified"] as const;
export type FigureKey = (typeof FIGURES)[number];

export function isFigure(value: unknown): value is FigureKey {
  return typeof value === "string" && (FIGURES as readonly string[]).includes(value);
}

export function matchesFigure(row: CertificationEnrollmentRow, figure: FigureKey): boolean {
  switch (figure) {
    case "ready":
      return row.status === "READY_FOR_CLOSEOUT";
    case "certified":
      return row.status === "CERTIFIED";
    default:
      return row.situation === figure;
  }
}

export function figureValue(counts: EnrollmentCounts, figure: FigureKey): number {
  switch (figure) {
    case "ready":
      return counts.by_status.READY_FOR_CLOSEOUT;
    case "certified":
      return counts.by_status.CERTIFIED;
    default:
      return counts.by_situation[figure];
  }
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, "es", { sensitivity: "base" });
}

/**
 * Inside an open situation, what waits longest first; closed ones newest
 * first. Ties by name. Mirrors the backend order so a client filter keeps it.
 */
export function compareUrgency(a: CertificationEnrollmentRow, b: CertificationEnrollmentRow): number {
  if (a.situation === "cerrado" && b.situation === "cerrado") {
    const la = dayOf(closedOn(a)) ?? "";
    const lb = dayOf(closedOn(b)) ?? "";
    if (la !== lb) return la < lb ? 1 : -1;
  } else {
    const wa = dayOf(waitingSince(a)) ?? "9999-12-31";
    const wb = dayOf(waitingSince(b)) ?? "9999-12-31";
    if (wa !== wb) return wa < wb ? -1 : 1;
  }
  return compareText(enrollmentFullName(a), enrollmentFullName(b));
}

export type SituationGroup = { situation: EnrollmentSituation; rows: CertificationEnrollmentRow[] };

/** The rows of a figure (or all), grouped by situation in the mockup order; empty groups dropped. */
export function groupBySituation(
  rows: readonly CertificationEnrollmentRow[],
  figure: FigureKey | null,
): SituationGroup[] {
  const shown = figure ? rows.filter((row) => matchesFigure(row, figure)) : rows;
  return SITUATIONS.map((situation) => ({
    situation,
    rows: shown.filter((row) => row.situation === situation).sort(compareUrgency),
  })).filter((group) => group.rows.length > 0);
}

/** Active enrollments (everything but the closed group). */
export function activeCount(counts: EnrollmentCounts): number {
  return Math.max(0, counts.total - counts.by_situation.cerrado);
}

// ─── Next step ───────────────────────────────────────────────────────────────

export type NextStepIcon =
  | "certified"
  | "withdrawn"
  | "expired"
  | "waiting"
  | "returned"
  | "closeout"
  | "idle"
  | "forward";

/**
 * The current state in ONE line plus the ONE next step (mockup `E.next`). The
 * component writes it with `evaluation.certYear.certifications.next.<kind>`.
 */
export type NextStep =
  | { kind: "certified"; icon: "certified"; date: string | null }
  | { kind: "withdrawn"; icon: "withdrawn"; date: string | null; approved: number; total: number }
  | { kind: "expired"; icon: "expired"; date: string | null; approved: number; total: number }
  | { kind: "finalReview"; icon: "waiting"; days: number }
  | { kind: "approved"; icon: "waiting"; days: number }
  | { kind: "closeoutChanges"; icon: "returned"; days: number }
  | { kind: "readyForCloseout"; icon: "closeout"; days: number }
  | { kind: "submittedOne"; icon: "waiting"; days: number; requirement: string }
  | { kind: "submittedMany"; icon: "waiting"; days: number; count: number }
  | { kind: "changesOne"; icon: "returned"; days: number; requirement: string }
  | { kind: "changesMany"; icon: "returned"; days: number; count: number }
  | { kind: "idle"; icon: "idle"; days: number; requirement: string }
  | { kind: "notStarted"; icon: "forward"; requirement: string }
  | { kind: "next"; icon: "forward"; requirement: string }
  | { kind: "nextDraft"; icon: "forward"; requirement: string; days: number | null }
  | { kind: "allDone"; icon: "forward" };

export function nextStep(row: CertificationEnrollmentRow, today: string): NextStep {
  const wait = waitDays(row, today);
  const { approved, total } = row.summary;
  switch (row.status) {
    case "CERTIFIED":
      return { kind: "certified", icon: "certified", date: row.certified_at ?? closedOn(row) };
    case "WITHDRAWN":
      return { kind: "withdrawn", icon: "withdrawn", date: row.withdrawn_at ?? closedOn(row), approved, total };
    case "EXPIRED":
      return { kind: "expired", icon: "expired", date: row.expires_at ?? closedOn(row), approved, total };
    case "SUBMITTED_FOR_FINAL_REVIEW":
      return { kind: "finalReview", icon: "waiting", days: wait };
    case "APPROVED":
      return { kind: "approved", icon: "waiting", days: wait };
    case "CHANGES_REQUESTED":
      return { kind: "closeoutChanges", icon: "returned", days: wait };
    case "READY_FOR_CLOSEOUT":
      return { kind: "readyForCloseout", icon: "closeout", days: wait };
    default:
      break;
  }
  const submitted = row.submitted_requirements;
  const changes = row.changes_requested_requirements;
  if (submitted.length === 1) return { kind: "submittedOne", icon: "waiting", days: wait, requirement: submitted[0].name };
  if (submitted.length > 1) return { kind: "submittedMany", icon: "waiting", days: wait, count: submitted.length };
  if (changes.length === 1) return { kind: "changesOne", icon: "returned", days: wait, requirement: changes[0].name };
  if (changes.length > 1) return { kind: "changesMany", icon: "returned", days: wait, count: changes.length };

  const next = row.next_requirement;
  if (!next) return { kind: "allDone", icon: "forward" };
  if (row.situation === "parado") return { kind: "idle", icon: "idle", days: idleDays(row, today), requirement: next.name };
  if (next.status === "DRAFT") {
    return { kind: "nextDraft", icon: "forward", requirement: next.name, days: daysSince(next.draft_saved_at, today) };
  }
  if (approved === 0 && row.summary.draft === 0) return { kind: "notStarted", icon: "forward", requirement: next.name };
  return { kind: "next", icon: "forward", requirement: next.name };
}

// ─── Withdraw (D4) ───────────────────────────────────────────────────────────

/** Why «Retirar» is disabled for this row (a key of `…certifications.withdraw.blocked`), or null. */
export type WithdrawBlock =
  | "noPermission"
  | "SUBMITTED_FOR_FINAL_REVIEW"
  | "APPROVED"
  | "CERTIFIED"
  | "WITHDRAWN"
  | "EXPIRED";

export function withdrawBlock(row: Pick<CertificationEnrollmentRow, "status">, canWithdraw: boolean): WithdrawBlock | null {
  if (!canWithdraw) return "noPermission";
  if (WITHDRAWABLE_STATUSES.includes(row.status)) return null;
  switch (row.status) {
    case "SUBMITTED_FOR_FINAL_REVIEW":
    case "APPROVED":
    case "CERTIFIED":
    case "WITHDRAWN":
    case "EXPIRED":
      return row.status;
    default:
      return null;
  }
}
