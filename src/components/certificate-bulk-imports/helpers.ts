import type {
  CertificateBulkImportFile,
  CertificateBulkImportItem,
  CertificateBulkImportUser,
} from "@/lib/api/certificate-bulk-imports";

/** Full name of the member; `fallback` (translated by the caller) when the API sent none. */
export function formatUserName(user?: CertificateBulkImportUser | null, fallback = "—"): string {
  if (!user) return fallback;
  const parts = [user.name, user.paternal_last_name, user.maternal_last_name]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : (user.email ?? fallback);
}

/** First given name, for sentences that talk to the reviewer about the member. */
export function firstName(user?: CertificateBulkImportUser | null, fallback = "—"): string {
  const first = user?.name?.trim().split(/\s+/)[0];
  return first || fallback;
}

export function isReviewableItem(item: CertificateBulkImportItem): boolean {
  return item.status === "SUBMITTED" || item.status === "RESUBMITTED";
}

export type ProofTarget = { fileId: string; page: number };

/**
 * Where "Ver en el comprobante" opens for a row (same rule as the member app):
 * the file is `source_file_id` when it is still in `files`, otherwise the first
 * file. `source_page` only counts when the file came from `source_file_id` and
 * fits in `page_count` (unknown `page_count` only needs >= 1); any other case
 * opens page 1, so inconsistent data never breaks the viewer.
 * Returns null when the batch has no visible files.
 */
export function resolveProofTarget(
  item: Pick<CertificateBulkImportItem, "source_file_id" | "source_page">,
  files: readonly CertificateBulkImportFile[],
): ProofTarget | null {
  const first = files[0];
  if (!first) return null;

  const source = item.source_file_id
    ? files.find((file) => file.file_id === item.source_file_id)
    : undefined;
  if (!source) return { fileId: first.file_id, page: 1 };

  const page = item.source_page;
  const pageCount = source.page_count;
  const validPage =
    typeof page === "number" &&
    Number.isInteger(page) &&
    page >= 1 &&
    (typeof pageCount !== "number" || page <= pageCount);
  return { fileId: source.file_id, page: validPage ? page : 1 };
}

/** What a reviewer decision changes on a row, taken from the API response. */
export type ItemDecision = Pick<CertificateBulkImportItem, "status"> &
  Partial<
    Pick<CertificateBulkImportItem, "rejection_reason" | "reviewed_at" | "instructor_conflict" | "approval_comment" | "reviewed_by">
  >;

/**
 * Builds the local copy of a decision from the item the API returned. Only the
 * fields a decision changes are kept (the approve response also carries
 * unrelated columns). The status falls back to the action when the response has
 * none, so a decision never leaves the row looking undecided.
 */
export function buildItemDecision(
  action: "approve" | "reject",
  decided?: Partial<CertificateBulkImportItem> | null,
): ItemDecision {
  const fallbackStatus = action === "approve" ? "APPROVED" : "REJECTED";
  const decision: ItemDecision = {
    status: decided?.status === "APPROVED" || decided?.status === "REJECTED" ? decided.status : fallbackStatus,
  };
  if (decided?.rejection_reason !== undefined) decision.rejection_reason = decided.rejection_reason;
  if (decided?.reviewed_at !== undefined) decision.reviewed_at = decided.reviewed_at;
  if (decided?.instructor_conflict !== undefined) decision.instructor_conflict = decided.instructor_conflict;
  if (decided?.approval_comment !== undefined) decision.approval_comment = decided.approval_comment;
  if (decided?.reviewed_by !== undefined) decision.reviewed_by = decided.reviewed_by;
  return decision;
}

/**
 * Overlays locally known decisions on the rows the server sent. A decision only
 * applies while the server row is still reviewable: once the server reports the
 * row as decided, the server wins (and a later resubmission is never masked).
 */
export function applyItemDecisions(
  items: readonly CertificateBulkImportItem[],
  decisions: Readonly<Record<string, ItemDecision>>,
): CertificateBulkImportItem[] {
  return items.map((item) => {
    const decision = decisions[item.item_id];
    return decision && isReviewableItem(item) ? { ...item, ...decision } : item;
  });
}

/** Ids of locally decided rows the server data has not caught up with yet. */
export function undeliveredDecisionIds(
  items: readonly CertificateBulkImportItem[],
  decisions: Readonly<Record<string, ItemDecision>>,
): string[] {
  return items
    .filter((item) => decisions[item.item_id] !== undefined && isReviewableItem(item))
    .map((item) => item.item_id);
}
