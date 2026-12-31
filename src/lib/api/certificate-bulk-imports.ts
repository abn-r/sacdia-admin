import { apiRequest, apiRequestFromClient } from "@/lib/api/client";

export type CertificateBulkImportBatchStatus =
  | "DRAFT"
  | "READY_TO_SUBMIT"
  | "SUBMITTED"
  | "PARTIALLY_APPROVED"
  | "APPROVED"
  | "REJECTED"
  | "NEEDS_CORRECTION";

export type CertificateBulkImportItemStatus =
  | "NEEDS_REVIEW"
  | "READY"
  | "SUBMITTED"
  | "APPROVED"
  | "REJECTED"
  | "RESUBMITTED";

export type CertificateBulkImportItemType = "HONOR" | "CLASS";

export type CertificateBulkImportUser = {
  user_id: string;
  name?: string | null;
  paternal_last_name?: string | null;
  maternal_last_name?: string | null;
  email?: string | null;
};

export type CertificateBulkImportFile = {
  file_id: string;
  batch_id: string;
  file_url: string;
  file_name: string;
  file_type: string;
  uploaded_at: string;
  ocr_raw_text?: string | null;
  jurisdiction?: string | null;
  /** Pages in the file (images are 1). Null/absent for files created before M2. */
  page_count?: number | null;
};

/** Estado de lectura OCR del lote. `null` = nunca se pidió; la clave puede faltar. */
export type CertificateBulkImportOcrState =
  | "pending"
  | "running"
  | "done"
  | "empty"
  | "failed";

/**
 * Instructor declared on a HONOR row. The admin never receives `photo_url` or
 * the email. A deleted account arrives as "Usuario eliminado" in `display_name`.
 */
export type CertificateBulkImportInstructor = {
  kind: "USER" | "EXTERNAL";
  user_id?: string;
  display_name: string;
};

export type CertificateBulkImportPerson = { user_id: string; name: string };

export type CertificateBulkImportBlockerDetail = {
  code: string;
  age_at_year_start?: number | null;
  minimum_age?: number | null;
  year_label?: string | null;
};

/** Values before the member's correction; only the fields in `changed_fields` are present. */
export type CertificateBulkImportCorrection = {
  at: string;
  changed_fields: string[];
  previous?: {
    honor_name?: string | null;
    class_name?: string | null;
    completed_at?: string | null;
    instructor_name?: string | null;
  } | null;
  previous_reason?: string | null;
};

export type CertificateBulkImportItem = {
  item_id: string;
  batch_id: string;
  item_type: CertificateBulkImportItemType;
  detected_name?: string | null;
  detected_date?: string | null;
  completed_at?: string | null;
  ocr_confidence?: number | null;
  field_confidence?: unknown;
  status: CertificateBulkImportItemStatus;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  applied_entity_type?: string | null;
  applied_entity_id?: number | null;
  /** Codes of what stops the approval (e.g. AGE_BELOW_MINIMUM). Empty or absent = nothing blocks. */
  approval_blockers?: string[];
  /** Numbers and labels behind the blocker codes. May be absent: the notices then read without numbers. */
  approval_blocker_details?: CertificateBulkImportBlockerDetail[];
  operational_reconciliation?: {
    ecclesiastical_year_label?: string | null;
    enrollment_id: number;
    ecclesiastical_year_id: number;
    enrollment_date: string;
    investiture_status: string;
    modified_at: string;
    record_kind: string;
  } | null;
  honor?: {
    honor_id: number;
    name: string;
    honor_image?: string | null;
    category?: { honor_category_id: number; name: string } | null;
  } | null;
  /** Extended with asset_code for GM-01/GM-02/GM-03 branch logic */
  class?: {
    class_id: number;
    name: string;
    asset_code?: string | null;
    club_type?: { club_type_id: number; name: string } | null;
  } | null;
  /** `null` = no instructor declared; absent = backend did not send it. */
  instructor?: CertificateBulkImportInstructor | null;
  /** An approved honor with another instructor already exists; the existing one is kept. */
  instructor_conflict?: boolean;
  /** Comment of the latest approval of this row, if the reviewer left one. */
  approval_comment?: string | null;
  /** Who decided the row last. */
  reviewed_by?: CertificateBulkImportPerson | null;
  /** What the member changed when correcting this row, from its latest resubmission. */
  last_correction?: CertificateBulkImportCorrection | null;
  /** File (of `files[]`) and page inside it where the OCR read this row. */
  source_file_id?: string | null;
  source_page?: number | null;
};

export type CertificateBulkImportEvent = {
  event_id: string;
  batch_id: string;
  item_id?: string | null;
  action: string;
  performed_by_id?: string | null;
  performed_by?: CertificateBulkImportPerson | null;
  comment?: string | null;
  payload?: unknown;
  created_at: string;
};

export type CertificateBulkImportLocalField = { local_field_id: number; name: string };

export type CertificateBulkImportMemberClub = {
  club_id: number;
  club_name: string;
  club_section_id: number;
  club_type?: { club_type_id: number; name: string } | null;
};

/** The three tabs of the queue; every batch is in exactly one. */
export type CertificateBulkImportTab = "decide" | "member" | "done";

export const CERTIFICATE_BULK_IMPORT_TABS: readonly CertificateBulkImportTab[] = ["decide", "member", "done"];

export function isCertificateBulkImportTab(value: string | null | undefined): value is CertificateBulkImportTab {
  return (CERTIFICATE_BULK_IMPORT_TABS as readonly string[]).includes(value ?? "");
}

export type CertificateBulkImportBatch = {
  batch_id: string;
  user_id: string;
  local_field_id?: number | null;
  local_field?: CertificateBulkImportLocalField | null;
  member_club?: CertificateBulkImportMemberClub | null;
  status: CertificateBulkImportBatchStatus;
  /** Detail only. `null` = OCR never requested; the key may be missing. */
  ocr_state?: CertificateBulkImportOcrState | null;
  /** Only meaningful with `ocr_state: "failed"`, e.g. CERTIFICATE_IMPORT_OCR_QUOTA. */
  ocr_error_code?: string | null;
  raw_ocr_payload?: unknown;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  created_at?: string | null;
  modified_at?: string | null;
  /** Items of Guia Mayor advanced / instructor that this screen hides (they go to Validacion GM). */
  institutional_item_count?: number;
  user?: CertificateBulkImportUser | null;
  files?: CertificateBulkImportFile[];
  items?: CertificateBulkImportItem[];
  events?: CertificateBulkImportEvent[];
};

export type CertificateBulkImportSummaryItem = {
  item_id: string;
  item_type: CertificateBulkImportItemType;
  status: CertificateBulkImportItemStatus;
  honor?: { honor_id: number; name: string; honor_image?: string | null } | null;
  class?: { class_id: number; name: string; asset_code?: string | null } | null;
};

/** One row of the queue. */
export type CertificateBulkImportSummary = {
  batch_id: string;
  submitted_at: string | null;
  reviewed_at?: string | null;
  local_field?: CertificateBulkImportLocalField | null;
  user?: CertificateBulkImportUser | null;
  member_club?: CertificateBulkImportMemberClub | null;
  items: CertificateBulkImportSummaryItem[];
  item_counts: { total: number; open: number; resubmitted: number; approved: number; rejected: number };
  file_count: number;
};

export type CertificateBulkImportListMeta = {
  page: number;
  limit: number;
  total: number;
  /** Batches per tab under the search and filters (not the tab). */
  counts: Record<CertificateBulkImportTab, number>;
  /** Certificates waiting for a decision, in all the `decide` batches. */
  open_items: number;
  oldest_submitted_at: string | null;
  scope: { global: boolean; local_field?: CertificateBulkImportLocalField | null };
  /** Only for global reviewers. */
  fields?: CertificateBulkImportLocalField[];
};

export type PaginatedCertificateBulkImports = {
  items: CertificateBulkImportSummary[];
  meta: CertificateBulkImportListMeta;
};

export type CertificateBulkImportsQuery = {
  tab?: CertificateBulkImportTab;
  search?: string;
  local_field_id?: number;
  club_type_id?: number;
  page?: number;
  limit?: number;
};

export type ApproveCertificateBulkImportPayload = {
  comment?: string;
  reconcile_enrollment_id?: number;
  expected_modified_at?: string;
};

export type RejectCertificateBulkImportPayload = {
  reason: string;
};

type ApiEnvelope<T> = { status: string; data: T };

function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (payload && typeof payload === "object" && "data" in payload && "status" in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

/** GET /admin/certificate-bulk-imports: the queue, one tab at a time. */
export async function listCertificateBulkImports(
  query: CertificateBulkImportsQuery = {},
): Promise<PaginatedCertificateBulkImports> {
  const params: Record<string, string | number | undefined> = {
    tab: query.tab ?? "decide",
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    search: query.search || undefined,
    local_field_id: query.local_field_id,
    club_type_id: query.club_type_id,
  };
  const res = await apiRequest<ApiEnvelope<PaginatedCertificateBulkImports>>("/admin/certificate-bulk-imports", {
    params,
  });
  return unwrap(res);
}

export async function getCertificateBulkImportDetail(batchId: string): Promise<CertificateBulkImportBatch> {
  const res = await apiRequest<ApiEnvelope<CertificateBulkImportBatch>>(
    `/admin/certificate-bulk-imports/${batchId}`,
  );
  return unwrap(res);
}

export async function approveCertificateBulkImportItem(
  batchId: string,
  itemId: string,
  payload: ApproveCertificateBulkImportPayload = {},
): Promise<CertificateBulkImportItem> {
  const res = await apiRequestFromClient<ApiEnvelope<CertificateBulkImportItem>>(
    `/admin/certificate-bulk-imports/${batchId}/items/${itemId}/approve`,
    { method: "POST", body: payload },
  );
  return unwrap(res);
}

export async function rejectCertificateBulkImportItem(
  batchId: string,
  itemId: string,
  payload: RejectCertificateBulkImportPayload,
): Promise<CertificateBulkImportItem> {
  const res = await apiRequestFromClient<ApiEnvelope<CertificateBulkImportItem>>(
    `/admin/certificate-bulk-imports/${batchId}/items/${itemId}/reject`,
    { method: "POST", body: payload },
  );
  return unwrap(res);
}

export type FileDownloadUrl = {
  file_id: string;
  download_url: string;
  expires_in: number;
};

/**
 * Fetches a short-lived signed download URL for a batch file.
 * Use this instead of rendering file_url directly — evidence files are private.
 * Endpoint: GET /api/v1/certificate-bulk-imports/:batchId/files/:fileId/download
 */
export async function getCertificateBulkImportFileDownloadUrl(
  batchId: string,
  fileId: string,
): Promise<FileDownloadUrl> {
  const res = await apiRequestFromClient<ApiEnvelope<FileDownloadUrl>>(
    `/certificate-bulk-imports/${batchId}/files/${fileId}/download`,
  );
  return unwrap(res);
}
