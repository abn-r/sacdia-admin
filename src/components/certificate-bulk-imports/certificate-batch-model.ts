import type {
  CertificateBulkImportBatch,
  CertificateBulkImportBlockerDetail,
  CertificateBulkImportEvent,
  CertificateBulkImportItem,
  CertificateBulkImportSummaryItem,
} from "@/lib/api/certificate-bulk-imports";

/** A batch is late for the reviewer once it has waited this many days. */
export const LATE_AFTER_DAYS = 7;

/** GM-01 substitutes the current enrollment with one INVESTIDO row. */
export const GM01_CODE = "GM-01";

/** GM-02 / GM-03 go to the institutional queue, never to Campo Local. */
const INSTITUTIONAL_ASSET_CODES = ["GM-02", "GM-03"];

export function isInstitutionalItem(item: Pick<CertificateBulkImportItem, "class">): boolean {
  return INSTITUTIONAL_ASSET_CODES.includes(item.class?.asset_code ?? "");
}

export function isOpenStatus(status: string): boolean {
  return status === "SUBMITTED" || status === "RESUBMITTED";
}

export function itemTitle(item: Pick<CertificateBulkImportSummaryItem, "honor" | "class">): string {
  return item.honor?.name ?? item.class?.name ?? "—";
}

/** How many honors and classes a batch carries. */
export function contentCounts(items: ReadonlyArray<{ item_type: string }>): { honors: number; classes: number } {
  const honors = items.filter((item) => item.item_type === "HONOR").length;
  return { honors, classes: items.length - honors };
}

export type ReadMatch = "ok" | "similar" | "different" | "failed" | "empty";

const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** What the page says against what the member chose. */
export function readMatch(
  item: Pick<CertificateBulkImportItem, "detected_name" | "honor" | "class">,
  readingFailed: boolean,
): ReadMatch {
  const read = item.detected_name;
  if (read == null || read === "") return readingFailed ? "failed" : "empty";
  const a = fold(read);
  const t = fold(itemTitle(item));
  if (a === t) return "ok";
  if (t.startsWith(a) || a.startsWith(t) || a.slice(0, 4) === t.slice(0, 4)) return "similar";
  return "different";
}

/** Calendar day of an ISO value (`YYYY-MM-DD`), or null. */
export function civilDay(value?: string | null): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value ?? "");
  return match?.[1] ?? null;
}

/**
 * The backend keeps `detected_date` only when the page's date was out of range
 * (an impossible date). It matters while the row is open and differs from what
 * the member typed.
 */
export function hasImpossibleReadDate(item: Pick<CertificateBulkImportItem, "detected_date" | "completed_at" | "status">): boolean {
  const read = civilDay(item.detected_date);
  return Boolean(read) && read !== civilDay(item.completed_at) && isOpenStatus(item.status);
}

export function blockerDetail(
  item: Pick<CertificateBulkImportItem, "approval_blocker_details">,
  code: string,
): CertificateBulkImportBlockerDetail | undefined {
  return item.approval_blocker_details?.find((detail) => detail.code === code);
}

export function hasBlockers(item: Pick<CertificateBulkImportItem, "approval_blockers">): boolean {
  return (item.approval_blockers?.length ?? 0) > 0;
}

/** Latest event of an action for a row (events arrive oldest first). */
export function latestItemEvent(
  events: readonly CertificateBulkImportEvent[],
  itemId: string,
  action: string,
): CertificateBulkImportEvent | undefined {
  return [...events]
    .filter((event) => event.item_id === itemId && event.action === action)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

/** Events the history shows, newest first. The rest (drafts, reading) is noise for the reviewer. */
export const HISTORY_ACTIONS = ["BATCH_SUBMITTED", "ITEM_APPROVED", "ITEM_REJECTED", "ITEM_RESUBMITTED"] as const;

export function historyEvents(events: readonly CertificateBulkImportEvent[]): CertificateBulkImportEvent[] {
  return events
    .filter((event) => (HISTORY_ACTIONS as readonly string[]).includes(event.action))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export type BatchSituation = "decide" | "member" | "done";

/** The tab a batch belongs to, from its visible rows (same rule as the API). */
export function batchSituation(items: readonly Pick<CertificateBulkImportItem, "status">[]): BatchSituation {
  if (items.some((item) => isOpenStatus(item.status))) return "decide";
  if (items.some((item) => item.status === "REJECTED")) return "member";
  return "done";
}

export function visibleItems(batch: Pick<CertificateBulkImportBatch, "items">): CertificateBulkImportItem[] {
  return (batch.items ?? []).filter((item) => !isInstitutionalItem(item));
}
