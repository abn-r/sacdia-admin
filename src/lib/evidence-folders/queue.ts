import type {
  AnnualFolderEvaluationQueueItem,
  AnnualFolderSituation,
} from "@/lib/api/annual-folders";
import { ANNUAL_FOLDER_SITUATIONS } from "@/lib/api/annual-folders";

/**
 * Pure helpers of the evidence-folder queue. The tabs ARE the situations of
 * the server (por_evaluar, en_union, con_el_club, lista_para_cerrar, cerrada):
 * a folder lives in exactly one. Server pages may import this module: it has
 * no "use client".
 */

export const QUEUE_TABS = ANNUAL_FOLDER_SITUATIONS;
export type QueueTab = AnnualFolderSituation;
export const DEFAULT_QUEUE_TAB: QueueTab = "por_evaluar";

/** The union works its own tab first; everyone else starts on «Por evaluar». */
export function defaultQueueTab(canConfirmUnion: boolean): QueueTab {
  return canConfirmUnion ? "en_union" : DEFAULT_QUEUE_TAB;
}

export const QUEUE_PAGE_SIZES = [20, 50, 100] as const;
/** The API caps `limit` at 100 per page. */
export const QUEUE_MAX_LIMIT = 100;

export const ALL_FILTER = "all";

export function parseQueueTab(
  raw: string | null | undefined,
  fallback: QueueTab = DEFAULT_QUEUE_TAB,
): QueueTab {
  return (QUEUE_TABS as readonly string[]).includes(raw ?? "")
    ? (raw as QueueTab)
    : fallback;
}

export type QueueFilters = {
  search: string;
  clubTypeId: string;
  unionId: string;
  localFieldId: string;
};

export const EMPTY_QUEUE_FILTERS: QueueFilters = {
  search: "",
  clubTypeId: ALL_FILTER,
  unionId: ALL_FILTER,
  localFieldId: ALL_FILTER,
};

export function hasActiveQueueFilters(filters: QueueFilters): boolean {
  return (
    filters.search.trim() !== "" ||
    filters.clubTypeId !== ALL_FILTER ||
    filters.unionId !== ALL_FILTER ||
    filters.localFieldId !== ALL_FILTER
  );
}

function numericOrUndefined(value: string): number | undefined {
  if (value === ALL_FILTER) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function buildQueueParams(
  tab: QueueTab,
  filters: QueueFilters,
  page: number,
  limit: number,
) {
  const search = filters.search.trim();
  return {
    situation: tab,
    page: Math.max(1, page),
    limit: Math.min(Math.max(1, limit), QUEUE_MAX_LIMIT),
    ...(search ? { search } : {}),
    ...(numericOrUndefined(filters.clubTypeId) !== undefined
      ? { club_type_id: numericOrUndefined(filters.clubTypeId) }
      : {}),
    ...(numericOrUndefined(filters.unionId) !== undefined
      ? { union_id: numericOrUndefined(filters.unionId) }
      : {}),
    ...(numericOrUndefined(filters.localFieldId) !== undefined
      ? { local_field_id: numericOrUndefined(filters.localFieldId) }
      : {}),
  };
}

/** Days a folder (or a SUBMITTED apartado) waiting counts as late in the queue. */
export const LATE_WAIT_DAYS = 10;

/** Whole days between an ISO date and `now` (never negative). */
export function daysSince(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now - time) / 86_400_000));
}

/**
 * Whole days from `now` to a closing date (negative once it passed). Dates are
 * compared by calendar day so «hoy» is 0 whatever the hour.
 */
export function daysUntil(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const target = Date.parse(iso.slice(0, 10));
  if (Number.isNaN(target)) return null;
  const today = new Date(now);
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - todayUtc) / 86_400_000);
}

/** Points still missing to reach the template minimum (0 when reached or unknown). */
export function pointsGap(item: Pick<AnnualFolderEvaluationQueueItem, "total_earned_points" | "minimum_points">): number {
  const min = item.minimum_points ?? 0;
  return Math.max(0, min - (item.total_earned_points ?? 0));
}

/**
 * The date a folder has been waiting since: its oldest SUBMITTED apartado,
 * else the latest submission. Null for a folder nothing was sent for.
 */
export function waitingSince(item: AnnualFolderEvaluationQueueItem): string | null {
  return item.oldest_submitted_at ?? item.latest_submitted_at ?? null;
}

/**
 * Year and club-submission deadline the queue header states, taken from the
 * rows on screen. The deadline is only stated when every row agrees on it.
 */
export function queueHeaderFacts(
  rows: ReadonlyArray<Pick<AnnualFolderEvaluationQueueItem, "year_label" | "closing_date">>,
): { year: string | null; closingDate: string | null } {
  const year = rows.find((row) => row.year_label)?.year_label ?? null;
  const dates = new Set(rows.map((row) => row.closing_date).filter((d): d is string => !!d));
  return { year, closingDate: dates.size === 1 ? [...dates][0]! : null };
}

/** Only folders that wait on a reviewer can be «late». */
export function isLateInQueue(
  item: AnnualFolderEvaluationQueueItem,
  now: number = Date.now(),
): boolean {
  if (item.situation !== "por_evaluar" && item.situation !== "en_union") return false;
  const days = daysSince(waitingSince(item), now);
  return days !== null && days >= LATE_WAIT_DAYS;
}

export function queueTotalPages(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

/** The queue tab a folder link should open on (deep link `?focus=union`). */
export function folderPathWithFocus(basePath: string, tab: QueueTab): string {
  return tab === "en_union" ? `${basePath}?focus=union` : basePath;
}
