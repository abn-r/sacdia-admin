import { apiRequestFromClient } from "@/lib/api/client";

// ─── Types ────────────────────────────────────────────────────────────────────

export type EvidenceType = "class" | "honor";

export type ClassEvidenceStatus =
  | "PENDING"
  | "SUBMITTED"
  | "VALIDATED"
  | "REJECTED";

export type LegacyEvidenceStatus =
  | "pending"
  | "pendiente"
  | "validado"
  | "rechazado"
  | "rejected";

export type HonorValidationStatus =
  | "PENDING"
  | "PENDING_REVIEW"
  | "IN_PROGRESS"
  | "APPROVED"
  | "REJECTED";

export type HonorCompletionMode = "UNDECIDED" | "IN_APP" | "EXTERNAL";

export type EvidenceStatus =
  | ClassEvidenceStatus
  | HonorValidationStatus
  | LegacyEvidenceStatus;

export type EvidenceMutationStatus =
  | ClassEvidenceStatus
  | "APPROVED";

export type IdName = { id: number; name: string };

export type EvidenceItem = {
  id: number;
  type: EvidenceType;
  status: EvidenceStatus;
  member_name: string;
  member_id: string;
  /** Class or specialty display name (from backend enrichment). */
  entity_name?: string | null;
  /** Class section catalog name, or legacy combined label. */
  section_name: string;
  /** Section or specialty description (from backend enrichment). */
  entity_description?: string | null;
  /** Parent module name for class section evidence. */
  module_name?: string | null;
  file_count: number;
  submitted_at: string | null;
  validated_at: string | null;
  rejection_reason: string | null;
};

/** Where the member sits (the club section of the active assignment, inside the reviewer's scope). */
export type PendingClubFields = {
  club_id: number | null;
  club_name: string | null;
  club_type: IdName | null;
  local_field: IdName | null;
};

/** Review deadline of a queue item: 7 days from `submitted_at`, computed by the backend. */
export type PendingSlaFields = {
  due_at: string | null;
  is_late: boolean;
};

export type PendingHonorItem = EvidenceItem &
  PendingClubFields &
  PendingSlaFields & {
    type: "honor";
    honor_id: number;
    honor_image: string | null;
    honor_category: IdName | null;
    requirements_total: number;
    requirements_completed: number;
    completion_mode: HonorCompletionMode;
    instructor: { kind: "USER" | "EXTERNAL"; display_name: string } | null;
    has_completed_format: boolean;
  };

export type PendingClassItem = EvidenceItem &
  PendingClubFields &
  PendingSlaFields & {
    type: "class";
    class_id: number;
    /** Key of the class insignia (`CQ-01`...); null when the class has none. */
    class_asset_code: string | null;
  };

export type PendingEvidenceItem = PendingHonorItem | PendingClassItem;

export type EvidenceFile = {
  evidence_file_id: number;
  file_url: string;
  file_name: string;
  file_type: string;
  uploaded_at: string;
};

export type HonorRequirementReviewItem = {
  requirement_id: number;
  requirement_number: string;
  display_label: string | null;
  /** Parent requirement id; `null` for top-level requirements. */
  parent_id?: number | null;
  /** Full label, e.g. «4e» for sub-item «e» of requirement «4». */
  full_label?: string;
  requirement_text: string;
  requires_evidence: boolean;
  /** With sub-items: `true` once the ones it asks for are met. */
  completed: boolean;
  /** Not marked and not needed: its «choose N» group already has its N. */
  optional?: boolean;
  is_choice_group?: boolean;
  choice_min?: number | null;
  text_response: string | null;
  completed_at: string | null;
  evidence_count: number;
  evidences: EvidenceFile[];
};

export type HonorReviewPacket = {
  user_honor_id: number;
  honor_id: number;
  honor_name: string;
  validation_status: HonorValidationStatus;
  completion_mode: HonorCompletionMode;
  progress: {
    total_requirements: number;
    completed_count: number;
    progress_percentage: number;
  };
  completed_format_file: EvidenceFile | null;
  general_files: EvidenceFile[];
  requirement_files: EvidenceFile[];
  requirements: HonorRequirementReviewItem[];
};

/** Instructor declarado de una especialidad. Nunca incluye foto ni email. */
export type HonorInstructor =
  | { kind: "USER"; user_id: string; display_name: string }
  | { kind: "EXTERNAL"; display_name: string };

export type EvidenceDetail = EvidenceItem & {
  files: EvidenceFile[];
  validated_by_name: string | null;
  honor_review_packet?: HonorReviewPacket;
  /** Solo `honor`. `null` = sin instructor; ausente en backends anteriores. */
  instructor?: HonorInstructor | null;
  /** Solo `honor`. `YYYY-MM-DD` o ISO; `null` en filas anteriores. */
  completed_at?: string | null;
};

export type EvidenceHistoryEntry = {
  /** `SUBMITTED`, `APPROVED` or `REJECTED`. */
  action: string;
  performed_by_name: string | null;
  comment: string | null;
  created_at: string;
};

export type PaginatedEvidenceItems<T extends EvidenceItem = PendingEvidenceItem> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
  /** Overdue items of the WHOLE filtered set, not only of this page. */
  late_total: number;
};

/** Filters of the review queues, resolved by the server. */
export type ReviewQueueFilters = {
  q?: string;
  local_field_id?: number;
  club_id?: number;
  club_type_id?: number;
};

export type EvidenceSummaryTab = {
  pending: number;
  late: number;
  oldest_submitted_at: string | null;
};

export type EvidenceReviewSummary = {
  honor: EvidenceSummaryTab;
  class: EvidenceSummaryTab;
  /** `null` when the actor does not review instructor proposals. */
  instructor_proposals: { pending: number } | null;
  filters: {
    local_fields: IdName[];
    clubs: { id: number; name: string; local_field_id: number; club_type_ids: number[] }[];
  };
};

export type ResolvedDecisionKind = "honor" | "class" | "proposal";

export type ResolvedDecision = {
  kind: ResolvedDecisionKind;
  /** user_honor_id / section_progress_id; the uuid of a proposal. */
  id: number | string;
  member: { id: string; name: string };
  club: IdName | null;
  club_type: IdName | null;
  local_field: IdName | null;
  /** Honor name, or "Class · Module". */
  what: string;
  honor_id: number | null;
  honor_image: string | null;
  honor_category: IdName | null;
  class_id: number | null;
  class_name: string | null;
  class_asset_code: string | null;
  module_name: string | null;
  current_instructor: unknown;
  proposed_instructor: unknown;
  decision: "APPROVED" | "REJECTED";
  decided_at: string;
  decided_by_name: string | null;
  reason: string | null;
};

export type PaginatedResolvedDecisions = {
  data: ResolvedDecision[];
  total: number;
  page: number;
  limit: number;
};

export type BulkEvidenceResult = {
  succeeded: number[];
  failed: { id: number; reason: string }[];
};

// ─── Queues ───────────────────────────────────────────────────────────────────

type QueueParams = Record<string, string | number | boolean | undefined>;

function filterParams(filters: ReviewQueueFilters): QueueParams {
  const params: QueueParams = {};
  if (filters.q?.trim()) params.q = filters.q.trim();
  if (filters.local_field_id) params.local_field_id = filters.local_field_id;
  if (filters.club_id) params.club_id = filters.club_id;
  if (filters.club_type_id) params.club_type_id = filters.club_type_id;
  return params;
}

/**
 * GET /api/v1/evidence-review/pending
 * Oldest first, filtered and paginated by the server. `late_total` counts the
 * whole filtered set.
 */
export async function getEvidencePending(
  type: EvidenceType,
  page = 1,
  limit = 20,
  filters: ReviewQueueFilters = {},
): Promise<PaginatedEvidenceItems> {
  const res = await apiRequestFromClient<{ status: string; data: PaginatedEvidenceItems }>(
    "/evidence-review/pending",
    { params: { type, page, limit, ...filterParams(filters) } },
  );
  return (res as { data: PaginatedEvidenceItems }).data;
}

/** GET /api/v1/evidence-review/summary: counts per tab and the filter options in the actor's scope. */
export async function getEvidenceSummary(): Promise<EvidenceReviewSummary> {
  const res = await apiRequestFromClient<{ status: string; data: EvidenceReviewSummary }>(
    "/evidence-review/summary",
  );
  return (res as { data: EvidenceReviewSummary }).data;
}

/** GET /api/v1/evidence-review/resolved: what was decided in the last 30 days, newest first. */
export async function getEvidenceResolved(
  page = 1,
  limit = 20,
  filters: ReviewQueueFilters = {},
): Promise<PaginatedResolvedDecisions> {
  const res = await apiRequestFromClient<{ status: string; data: PaginatedResolvedDecisions }>(
    "/evidence-review/resolved",
    { params: { page, limit, ...filterParams(filters) } },
  );
  return (res as { data: PaginatedResolvedDecisions }).data;
}

// ─── Detail ───────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/evidence-review/:type/:id
 * Client-side only — called from the detail dialog component.
 */
export async function getEvidenceDetail(
  type: EvidenceType,
  id: number,
): Promise<EvidenceDetail> {
  const res = await apiRequestFromClient<{ status: string; data: EvidenceDetail }>(
    `/evidence-review/${type}/${id}`,
  );
  return (res as { data: EvidenceDetail }).data;
}

// ─── Single approve/reject ────────────────────────────────────────────────────

/**
 * POST /api/v1/evidence-review/:type/:id/approve
 * Client-side only (mutation)
 */
export async function approveEvidence(
  type: EvidenceType,
  id: number,
  comments?: string,
): Promise<{ id: number; type: EvidenceType; status: EvidenceMutationStatus }> {
  const res = await apiRequestFromClient<{
    status: string;
    data: { id: number; type: EvidenceType; status: EvidenceMutationStatus };
  }>(`/evidence-review/${type}/${id}/approve`, {
    method: "POST",
    body: { comments },
  });
  return (res as { data: { id: number; type: EvidenceType; status: EvidenceMutationStatus } }).data;
}

/**
 * POST /api/v1/evidence-review/:type/:id/reject
 * Client-side only (mutation)
 */
export async function rejectEvidence(
  type: EvidenceType,
  id: number,
  reason: string,
): Promise<{ id: number; type: EvidenceType; status: EvidenceMutationStatus }> {
  const res = await apiRequestFromClient<{
    status: string;
    data: { id: number; type: EvidenceType; status: EvidenceMutationStatus };
  }>(`/evidence-review/${type}/${id}/reject`, {
    method: "POST",
    body: { reason },
  });
  return (res as { data: { id: number; type: EvidenceType; status: EvidenceMutationStatus } }).data;
}

// ─── Bulk operations ──────────────────────────────────────────────────────────

/**
 * POST /api/v1/evidence-review/bulk-approve
 * Client-side only (mutation)
 */
export async function bulkApproveEvidence(payload: {
  ids: number[];
  type: EvidenceType;
  comments?: string;
}): Promise<BulkEvidenceResult> {
  const res = await apiRequestFromClient<{
    status: string;
    data: BulkEvidenceResult;
  }>("/evidence-review/bulk-approve", {
    method: "POST",
    body: payload,
  });
  return (res as { data: BulkEvidenceResult }).data;
}

/**
 * POST /api/v1/evidence-review/bulk-reject
 * Client-side only (mutation)
 */
export async function bulkRejectEvidence(payload: {
  ids: number[];
  type: EvidenceType;
  reason: string;
}): Promise<BulkEvidenceResult> {
  const res = await apiRequestFromClient<{
    status: string;
    data: BulkEvidenceResult;
  }>("/evidence-review/bulk-reject", {
    method: "POST",
    body: payload,
  });
  return (res as { data: BulkEvidenceResult }).data;
}

// ─── History ──────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/evidence-review/:type/:id/history
 */
export async function getEvidenceHistory(
  type: EvidenceType,
  id: number,
): Promise<EvidenceHistoryEntry[]> {
  const res = await apiRequestFromClient<{ status: string; data: EvidenceHistoryEntry[] }>(
    `/evidence-review/${type}/${id}/history`,
  );
  return (res as { data: EvidenceHistoryEntry[] }).data ?? [];
}
