/**
 * Admin API client for the counselor «constancia» review queue.
 * Backend: /service-credentials/review (permission `service_credentials:review`).
 * The server filters every call by the reviewer's scope; an out-of-scope id
 * answers 404.
 */
import { ApiError, apiRequest } from "@/lib/api/client";
import { REVIEW_REASON_MAX, REVIEW_REASON_MIN } from "@/lib/review/reason";
import { unwrapApiData } from "@/lib/api/unwrap";

export type ServiceCredentialReviewStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";

/** Days a pending constancia waits before it counts as late (backend LATE = 10, as Bandejas and Carpetas). */
export const SERVICE_CREDENTIAL_LATE_DAYS = 10;
/** Window of the «vencen en 60 días» filter. */
export const SERVICE_CREDENTIAL_EXPIRING_DAYS = 60;

/** Validity of an approval, computed by the backend by date (there is no «expired» state). */
export type ServiceCredentialValidity = "none" | "valid" | "expiring" | "expired";
/** `validity` query: only applies with `status=APPROVED`. */
export type ServiceCredentialValidityFilter = "all" | "expiring" | "expired";
export type ServiceCredentialFileKind = "pdf" | "image";
/** Section type of the club that shows (slug for the logo). */
export type ServiceCredentialClubType = "aventureros" | "conquistadores" | "guias-mayores";

/** The previous («Antes») or next («Después») constancia of the same person. */
export type ServiceCredentialNeighbour = {
  status: ServiceCredentialReviewStatus;
  submitted_at: string;
  reviewed_at: string | null;
};

/** Ecclesiastical year in force; its end is the approval's expiry. */
export type ServiceCredentialCurrentYear = { name: string; ends_on: string };

export type ServiceCredentialReviewItem = {
  credential_id: string;
  user: { user_id: string; name: string | null; photo_url: string | null };
  club_name: string | null;
  type: "COUNSELOR_TRAINING";
  /** Calendar date, YYYY-MM-DD. */
  completed_at: string;
  status: ServiceCredentialReviewStatus;
  created_at: string;
  reviewed_at: string | null;
  reviewer_role: string | null;
  /** Visible name of `reviewed_by`. */
  reviewer_name?: string | null;
  /** Club role slugs of the person this year, inside the reviewer's scope. */
  owner_roles?: string[];
  club_type?: ServiceCredentialClubType | string | null;
  local_field_name?: string | null;
  file_kind?: ServiceCredentialFileKind | null;
  /** APPROVED only; null otherwise. */
  validity?: ServiceCredentialValidity | null;
  previous?: ServiceCredentialNeighbour | null;
  next?: ServiceCredentialNeighbour | null;
  /** Calendar date YYYY-MM-DD of the approval's end; the Vigencia column reads it. */
  expires_at?: string | null;
  /** Reason of a rejection; the Motivo column reads it. */
  decision_reason?: string | null;
};

export type ServiceCredentialReviewCounts = {
  pending: number;
  approved: number;
  rejected: number;
  /** APPROVED that expire within 60 days. */
  approved_expiring?: number;
  /** APPROVED already expired. */
  approved_expired?: number;
};

export type ServiceCredentialLocalField = { id: number; name: string };

export type ServiceCredentialReviewPage = {
  items: ServiceCredentialReviewItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    /** Whole scope, regardless of the status filter; follows `search` and `local_field_id`. */
    counts: ServiceCredentialReviewCounts;
    /** PENDING_REVIEW waiting 10 days or more; ignores search and field filter. */
    pending_late?: number;
    /** Longest-waiting pending one; ignores search and field filter. */
    oldest_pending?: { name: string; submitted_at: string } | null;
    /** Local fields of the reviewer's scope, by name; the selector shows with 2 or more. */
    local_fields?: ServiceCredentialLocalField[];
  };
};

/** One of the person's other visible constancias (detail only). */
export type ServiceCredentialOther = {
  credential_id: string;
  status: ServiceCredentialReviewStatus;
  completed_at: string;
  submitted_at: string;
  reviewed_at: string | null;
  reviewer_name: string | null;
  reviewer_role: string | null;
  decision_reason: string | null;
  expires_at: string | null;
};

export type ServiceCredentialReviewDetail = ServiceCredentialReviewItem & {
  /** Signed URL, valid 900 s: refetch the detail when reopening. */
  file_url: string;
  file_name: string | null;
  mime_type: string | null;
  decision_reason: string | null;
  expires_at: string | null;
  /** Year in force; null when none is. Absent in an API without the field. */
  current_year?: ServiceCredentialCurrentYear | null;
  /** Other visible constancias of the same owner inside the scope, newest first. */
  other_credentials?: ServiceCredentialOther[];
};

export type ServiceCredentialReviewListParams = {
  status?: ServiceCredentialReviewStatus;
  /** Name of the person or of the club. */
  search?: string;
  /** APPROVED only. */
  validity?: ServiceCredentialValidityFilter;
  local_field_id?: number;
  page?: number;
  limit?: number;
};

export const SERVICE_CREDENTIAL_REASON_MIN = REVIEW_REASON_MIN;
export const SERVICE_CREDENTIAL_REASON_MAX = REVIEW_REASON_MAX;

const BASE = "/service-credentials/review";

export async function listServiceCredentialReviews(
  params: ServiceCredentialReviewListParams = {},
): Promise<ServiceCredentialReviewPage> {
  const query: Record<string, string | number> = {};
  if (params.status) query.status = params.status;
  const search = params.search?.trim();
  if (search) query.search = search;
  if (params.validity && params.validity !== "all") query.validity = params.validity;
  if (params.local_field_id) query.local_field_id = params.local_field_id;
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  const payload = await apiRequest<unknown>(BASE, { params: query });
  return unwrapApiData<ServiceCredentialReviewPage>(payload);
}

export async function getServiceCredentialReview(
  credentialId: string,
): Promise<ServiceCredentialReviewDetail> {
  const payload = await apiRequest<unknown>(`${BASE}/${credentialId}`);
  return unwrapApiData<ServiceCredentialReviewDetail>(payload);
}

/** The backend sets the expiry from the course's ecclesiastical year: no body. */
export async function approveServiceCredential(credentialId: string): Promise<ServiceCredentialReviewDetail> {
  const payload = await apiRequest<unknown>(`${BASE}/${credentialId}/approve`, {
    method: "POST",
    body: {},
  });
  return unwrapApiData<ServiceCredentialReviewDetail>(payload);
}

export async function rejectServiceCredential(
  credentialId: string,
  reason: string,
): Promise<ServiceCredentialReviewDetail> {
  const payload = await apiRequest<unknown>(`${BASE}/${credentialId}/reject`, {
    method: "POST",
    body: { reason: reason.trim() },
  });
  return unwrapApiData<ServiceCredentialReviewDetail>(payload);
}

/** Backend error `code` of an ApiError (flat, `error.code` or `errors.code`). */
export function getServiceCredentialErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== "object") {
    return null;
  }
  const payload = error.payload as {
    code?: unknown;
    error?: { code?: unknown };
    errors?: { code?: unknown };
  };
  if (typeof payload.code === "string") return payload.code;
  if (typeof payload.error?.code === "string") return payload.error.code;
  if (typeof payload.errors?.code === "string") return payload.errors.code;
  return null;
}
