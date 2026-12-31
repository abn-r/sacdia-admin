import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

// ─── Status ──────────────────────────────────────────────────────────────────

export type InstitutionalCertificateRequestStatus =
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED";

// ─── Event ───────────────────────────────────────────────────────────────────

export type InstitutionalCertificateRequestEvent = {
  event_id: string;
  action: string;
  comment?: string | null;
  revision: number;
  created_at: string;
  /** Who did it; null for system events. */
  performed_by_name?: string | null;
};

// ─── Pieces of an item ───────────────────────────────────────────────────────

export type InstitutionalRequestApplicant = {
  user_id: string;
  /** Full name. */
  name: string;
  /** YYYY-MM-DD, or null when the profile has no complete birthday. */
  birthday: string | null;
};

export type InstitutionalRequestClub = {
  club_id: number;
  name: string;
  club_type_id: number;
  club_type_name: string;
};

export type InstitutionalRequestLocalField = {
  local_field_id: number;
  name: string;
};

/** The ecclesiastical year that covers the certificate date. */
export type InstitutionalRequestYear = {
  year_id: number;
  name: string;
  /** YYYY-MM-DD. */
  start_date: string;
};

export type InstitutionalRequestReviewer = {
  user_id: string;
  name: string;
};

export type InstitutionalRequestDecisionBlock = "SELF_REVIEW" | "DECIDED";

// ─── Main entity (list item and base of the detail) ──────────────────────────

export type InstitutionalCertificateRequest = {
  request_id: string;
  user_id: string;
  class_id: number;
  asset_code: string;
  class_name: string;
  /** file_id links to a batch file; use getCertificateBulkImportFileDownloadUrl to get the signed URL */
  file_id: string;
  /** batch_id is needed to construct the download URL */
  batch_id?: string | null;
  status: InstitutionalCertificateRequestStatus;
  revision: number;
  /**
   * Certificate date (YYYY-MM-DD), the date on the original document.
   * Approval here is institutional validation, not class registration.
   */
  completed_at: string;
  ecclesiastical_year_id?: string | number | null;
  decision_reason?: string | null;
  reviewed_at?: string | null;
  /** Kept from the previous contract; `applicant.name` is the same text. */
  applicant_name: string;
  /** OCR: read from the document. MANUAL: typed by hand. */
  source: "OCR" | "MANUAL";
  /** Never shown by the panel: the checks live in the detail. Kept for older responses. */
  approval_blockers?: string[];
  enrollment_created?: false;
  events?: InstitutionalCertificateRequestEvent[];

  /** ISO date-time the request was sent. */
  submitted_at: string;
  applicant: InstitutionalRequestApplicant;
  /** Club of the person's most recent active assignment; null when there is none. */
  club: InstitutionalRequestClub | null;
  local_field: InstitutionalRequestLocalField | null;
  /** Null when the certificate date falls in no catalog year. */
  year: InstitutionalRequestYear | null;
  /** Minimum age of the class; null when the catalog has none. */
  minimum_age: number | null;
  /** Age on the first day of the year; null without a birthday or a year. */
  age_at_year_start: number | null;
  /** 1 + the length of the chain of rejected predecessors. */
  attempt: number;
  reviewed_by: InstitutionalRequestReviewer | null;
  can_decide: boolean;
  cannot_decide_reason: InstitutionalRequestDecisionBlock | null;
};

// ─── Detail only ─────────────────────────────────────────────────────────────

export type InstitutionalRequestFile = {
  file_id: string;
  file_name: string;
  file_type: string;
  page_count?: number | null;
  /** When the file was uploaded (ISO); differs from submitted_at on resubmissions. */
  uploaded_at?: string | null;
};

export type InstitutionalRequestPredecessor = {
  request_id: string;
  /** Certificate date of that attempt, YYYY-MM-DD. */
  completed_at: string;
  class_name: string;
  decision_reason: string | null;
  reviewed_at: string | null;
  reviewed_by_name: string | null;
  file_id: string;
  file_name: string;
  file_type: string;
  uploaded_at?: string | null;
  batch_id: string | null;
};

export type InstitutionalCertificateRequestDetail = InstitutionalCertificateRequest & {
  file: InstitutionalRequestFile | null;
  /** Page of the file the row came from, when known. */
  source_page: number | null;
  /** Null when SACDIA has no Guía Mayor investiture for the person. */
  guide_major: { investiture_year: number | null } | null;
  predecessor: InstitutionalRequestPredecessor | null;
  events: InstitutionalCertificateRequestEvent[];
};

// ─── Paginated list ───────────────────────────────────────────────────────────

export type InstitutionalCertificateRequestCounts = {
  PENDING_REVIEW: number;
  APPROVED: number;
  REJECTED: number;
};

export type PaginatedInstitutionalCertificateRequests = {
  items: InstitutionalCertificateRequest[];
  total: number;
  page: number;
  limit: number;
  /** Same filters as the list except `status`. */
  counts: InstitutionalCertificateRequestCounts;
};

// ─── Query params ─────────────────────────────────────────────────────────────

export type InstitutionalCertificateRequestSort = "oldest" | "newest";

export type InstitutionalCertificateRequestsQuery = {
  page?: number;
  limit?: number;
  status?: InstitutionalCertificateRequestStatus | "all";
  class_id?: number;
  local_field_id?: number;
  q?: string;
  sort?: InstitutionalCertificateRequestSort;
};

// ─── Action payloads ─────────────────────────────────────────────────────────

export type ApproveInstitutionalCertificateRequestPayload = {
  expected_revision: number;
  comment?: string;
};

export type RejectInstitutionalCertificateRequestPayload = {
  expected_revision: number;
  reason: string;
};

// ─── Envelope helpers ────────────────────────────────────────────────────────

type ApiEnvelope<T> = { status: string; data: T };

function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (payload && typeof payload === "object" && "data" in payload && "status" in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

export const EMPTY_INSTITUTIONAL_COUNTS: InstitutionalCertificateRequestCounts = {
  PENDING_REVIEW: 0,
  APPROVED: 0,
  REJECTED: 0,
};

// ─── API functions ───────────────────────────────────────────────────────────

/**
 * GET /api/v1/admin/certificate-import-institutional-requests
 * Only holders of `institutional_certificates.review`.
 */
export async function listInstitutionalCertificateRequests(
  query: InstitutionalCertificateRequestsQuery = {},
): Promise<PaginatedInstitutionalCertificateRequests> {
  const params: Record<string, string | number | boolean | undefined> = {
    page: query.page ?? 1,
    limit: query.limit ?? 50,
  };
  if (query.status && query.status !== "all") params.status = query.status;
  if (query.class_id) params.class_id = query.class_id;
  if (query.local_field_id) params.local_field_id = query.local_field_id;
  if (query.q?.trim()) params.q = query.q.trim();
  if (query.sort) params.sort = query.sort;

  const res = await apiRequest<ApiEnvelope<PaginatedInstitutionalCertificateRequests>>(
    "/admin/certificate-import-institutional-requests",
    { params },
  );
  const data = unwrap(res);
  return { ...data, counts: { ...EMPTY_INSTITUTIONAL_COUNTS, ...(data.counts ?? {}) } };
}

/**
 * GET /api/v1/admin/certificate-import-institutional-requests/:requestId
 */
export async function getInstitutionalCertificateRequestDetail(
  requestId: string,
): Promise<InstitutionalCertificateRequestDetail> {
  const res = await apiRequest<ApiEnvelope<InstitutionalCertificateRequestDetail>>(
    `/admin/certificate-import-institutional-requests/${requestId}`,
  );
  return unwrap(res);
}

/**
 * POST /api/v1/admin/certificate-import-institutional-requests/:requestId/approve
 * Approving means "institutional validation approved", NOT "class registered".
 */
export async function approveInstitutionalCertificateRequest(
  requestId: string,
  payload: ApproveInstitutionalCertificateRequestPayload,
): Promise<InstitutionalCertificateRequest> {
  const res = await apiRequestFromClient<ApiEnvelope<InstitutionalCertificateRequest>>(
    `/admin/certificate-import-institutional-requests/${requestId}/approve`,
    { method: "POST", body: payload },
  );
  return unwrap(res);
}

/**
 * POST /api/v1/admin/certificate-import-institutional-requests/:requestId/reject
 */
export async function rejectInstitutionalCertificateRequest(
  requestId: string,
  payload: RejectInstitutionalCertificateRequestPayload,
): Promise<InstitutionalCertificateRequest> {
  const res = await apiRequestFromClient<ApiEnvelope<InstitutionalCertificateRequest>>(
    `/admin/certificate-import-institutional-requests/${requestId}/reject`,
    { method: "POST", body: payload },
  );
  return unwrap(res);
}
