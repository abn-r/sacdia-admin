import {
  API_BASE_URL,
  apiRequest,
  apiRequestFromClient,
  getClientAuthToken,
} from "@/lib/api/client";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type ReportStatus = "draft" | "generated" | "submitted";

export type MonthlyReportId = string;
export type MonthlyReportEnrollmentId = string | number;

// ─── Types ────────────────────────────────────────────────────────────────────

export type MonthlyReportDirectivaMember = {
  user_id?: string | null;
  name?: string | null;
  role?: string | null;
};

export type MonthlyReportHonorDetail = {
  honor_name?: string | null;
  user_name?: string | null;
  validated?: boolean | null;
  date?: string | null;
};

export type MonthlyReportActivityItem = {
  activity_id?: number | string | null;
  name?: string | null;
  type?: string | null;
  date?: string | null;
};

/**
 * Shape produced by the backend generator (`MonthlyReportsService.preview()` ->
 * `auto_calculated`, frozen into `snapshot_data` on generate). It is NESTED.
 * Every key is optional: readers must tolerate missing values.
 *
 * The legacy flat keys (`members_total`, `activities_count`, ...) are kept as
 * optional fallbacks; the backend does not emit them today.
 */
export type MonthlyReportAutoData = {
  member_count?: number | null;
  directiva?: MonthlyReportDirectivaMember[] | null;
  honors?: {
    started?: number | null;
    completed?: number | null;
    details?: MonthlyReportHonorDetail[] | null;
  } | null;
  activities?: {
    total?: number | null;
    list?: MonthlyReportActivityItem[] | null;
  } | null;
  finances?: {
    income?: number | null;
    expenses?: number | null;
    balance?: number | null;
    total_balance?: number | null;
    transactions?: number | null;
  } | null;
  meeting_days?: string | null;
  // Legacy flat keys (not emitted by the backend generator)
  activities_count?: number | null;
  honors_earned?: number | null;
  classes_completed?: number | null;
  attendance_rate?: number | null;
  members_total?: number | null;
  members_active?: number | null;
  [key: string]: unknown;
};

export type MonthlyReportManualData = {
  // Administración
  weekly_meetings_held?: number | null;
  leadership_meetings?: number | null;
  parent_meetings?: number | null;
  special_events?: number | null;
  administrative_notes?: string | null;
  // Actividad misionera
  bible_studies_conducted?: number | null;
  souls_won?: number | null;
  community_outreach_events?: number | null;
  missionary_trips?: number | null;
  missionary_notes?: string | null;
  // Servicio
  service_hours_total?: number | null;
  service_projects?: number | null;
  volunteers_count?: number | null;
  service_notes?: string | null;
  // Extra
  challenges?: string | null;
  highlights?: string | null;
  prayer_requests?: string | null;
};

export type MonthlyReport = {
  report_id: MonthlyReportId;
  enrollment_id: MonthlyReportEnrollmentId;
  month: number;
  year: number;
  status: ReportStatus;
  auto_data?: MonthlyReportAutoData | null;
  manual_data?: MonthlyReportManualData | null;
  snapshot_data?: MonthlyReportAutoData | null;
  generated_at?: string | null;
  submitted_at?: string | null;
  pdf_r2_key?: string | null;
  pdf_size_bytes?: number | string | null;
  pdf_sha256?: string | null;
  pdf_generated_at?: string | null;
  pdf_template_version?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  /** Only present on GET :id; names the club and club type of the enrollment. */
  club_enrollment?: {
    club_section_id?: number | null;
    club_section?: {
      clubs?: { name?: string | null } | null;
      club_types?: { name?: string | null } | null;
    } | null;
  } | null;
};

/** "Club Águilas (Conquistadores)" for the confirmation copy; null when the API sent neither. */
export function formatMonthlyReportClubLabel(report: MonthlyReport): string | null {
  const section = report.club_enrollment?.club_section;
  const club = section?.clubs?.name?.trim();
  const clubType = section?.club_types?.name?.trim();
  if (club && clubType) return `${club} (${clubType})`;
  return club || clubType || null;
}

type ApiEnvelope<T> = { status: string; data: T };

type BackendMonthlyReport = Omit<
  MonthlyReport,
  "report_id" | "enrollment_id"
> & {
  monthly_report_id: string;
  club_enrollment_id: string;
};

function normalizeMonthlyReport(report: BackendMonthlyReport): MonthlyReport {
  const reportId = report.monthly_report_id;
  const enrollmentId = report.club_enrollment_id;

  if (!reportId || !enrollmentId) {
    throw new Error("Respuesta inválida del informe mensual");
  }

  return {
    ...report,
    report_id: reportId,
    enrollment_id: enrollmentId,
  };
}

export type MonthlyReportPreview = {
  enrollment_id: MonthlyReportEnrollmentId;
  month: number;
  year: number;
  auto_data: MonthlyReportAutoData;
};

export type UpdateManualDataPayload = MonthlyReportManualData;

// ─── API functions ─────────────────────────────────────────────────────────────

/**
 * GET /api/v1/monthly-reports/preview/:enrollmentId?month=&year=
 * Live preview of auto-calculated data. Server-side safe.
 * Backend answers `{ status, data: { enrollment, month, year, auto_calculated } }`.
 */
export async function previewMonthlyReport(
  enrollmentId: MonthlyReportEnrollmentId,
  month: number,
  year: number,
): Promise<MonthlyReportPreview> {
  const envelope = await apiRequest<
    ApiEnvelope<{ auto_calculated?: MonthlyReportAutoData | null }>
  >(`/monthly-reports/preview/${encodeURIComponent(String(enrollmentId))}`, {
    params: { month, year },
  });

  return {
    enrollment_id: enrollmentId,
    month,
    year,
    auto_data: envelope.data?.auto_calculated ?? {},
  };
}

/**
 * GET /api/v1/monthly-reports/enrollment/:enrollmentId?status=
 * List all reports for an enrollment. Server-side safe.
 */
export async function listMonthlyReports(
  enrollmentId: MonthlyReportEnrollmentId,
  status?: ReportStatus,
): Promise<MonthlyReport[]> {
  const params: Record<string, string | number | undefined> = {};
  if (status) params.status = status;

  const envelope = await apiRequest<ApiEnvelope<BackendMonthlyReport[]>>(
    `/monthly-reports/enrollment/${encodeURIComponent(String(enrollmentId))}`,
    { params },
  );

  return envelope.data.map(normalizeMonthlyReport);
}

/**
 * GET /api/v1/monthly-reports/:reportId
 * Get a single report. Server-side safe.
 */
export async function getMonthlyReport(reportId: MonthlyReportId): Promise<MonthlyReport> {
  const envelope = await apiRequest<ApiEnvelope<BackendMonthlyReport>>(
    `/monthly-reports/${encodeURIComponent(reportId)}`,
  );

  return normalizeMonthlyReport(envelope.data);
}

/**
 * POST /api/v1/monthly-reports/:enrollmentId?month=&year=
 * Create or get existing draft. Client-side only (mutation).
 */
export async function createOrGetDraftReport(
  enrollmentId: MonthlyReportEnrollmentId,
  month: number,
  year: number,
): Promise<MonthlyReport> {
  const envelope = await apiRequestFromClient<ApiEnvelope<BackendMonthlyReport>>(
    `/monthly-reports/${encodeURIComponent(String(enrollmentId))}`,
    {
      method: "POST",
      params: { month, year },
    },
  );

  return normalizeMonthlyReport(envelope.data);
}

/**
 * PATCH /api/v1/monthly-reports/:reportId/manual-data
 * Update manual fields. Client-side only (mutation).
 */
export async function updateManualData(
  reportId: MonthlyReportId,
  payload: UpdateManualDataPayload,
): Promise<MonthlyReport> {
  const envelope = await apiRequestFromClient<ApiEnvelope<BackendMonthlyReport>>(
    `/monthly-reports/${encodeURIComponent(reportId)}/manual-data`,
    {
      method: "PATCH",
      body: payload,
    },
  );

  return normalizeMonthlyReport(envelope.data);
}

/**
 * Result of generate/regenerate. The backend answers 202 with
 * `{ status: "accepted", data: { queued: true, monthly_report_id, status } }`
 * when the job was enqueued (poll GET :reportId), or `{ status: "success",
 * data: <report> }` when it ran inline (no Redis).
 */
export type MonthlyReportJobResult =
  | { queued: true; reportId: MonthlyReportId; status: string }
  | { queued: false; report: MonthlyReport };

type BackendQueuedJob = {
  queued: true;
  monthly_report_id: string;
  status: string;
};

function isQueuedJob(data: unknown): data is BackendQueuedJob {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { queued?: unknown }).queued === true &&
    typeof (data as { monthly_report_id?: unknown }).monthly_report_id === "string"
  );
}

function normalizeJobResponse(
  envelope: ApiEnvelope<BackendMonthlyReport | BackendQueuedJob>,
): MonthlyReportJobResult {
  const data = envelope.data;
  if (isQueuedJob(data)) {
    return { queued: true, reportId: data.monthly_report_id, status: data.status };
  }
  return { queued: false, report: normalizeMonthlyReport(data as BackendMonthlyReport) };
}

/**
 * POST /api/v1/monthly-reports/:reportId/generate
 * Freeze snapshot. Answers 202 (queued) or the report (inline).
 * Client-side only (mutation).
 */
export async function generateReport(reportId: MonthlyReportId): Promise<MonthlyReportJobResult> {
  const envelope = await apiRequestFromClient<
    ApiEnvelope<BackendMonthlyReport | BackendQueuedJob>
  >(`/monthly-reports/${encodeURIComponent(reportId)}/generate`, { method: "POST" });

  return normalizeJobResponse(envelope);
}

/**
 * POST /api/v1/monthly-reports/:reportId/regenerate
 * Re-render the frozen snapshot and overwrite the canonical private PDF artifact.
 * Answers 202 (queued) or the report (inline). Only `pdf_*` fields change;
 * `generated_at` and `snapshot_data` stay as they were.
 * Client-side only (mutation).
 */
export async function regenerateReport(reportId: MonthlyReportId): Promise<MonthlyReportJobResult> {
  const envelope = await apiRequestFromClient<
    ApiEnvelope<BackendMonthlyReport | BackendQueuedJob>
  >(`/monthly-reports/${encodeURIComponent(reportId)}/regenerate`, { method: "POST" });

  return normalizeJobResponse(envelope);
}

/**
 * GET /api/v1/monthly-reports/:reportId from the browser (used for polling
 * queued jobs). Client-side only.
 */
export async function fetchMonthlyReportFromClient(
  reportId: MonthlyReportId,
): Promise<MonthlyReport> {
  const envelope = await apiRequestFromClient<ApiEnvelope<BackendMonthlyReport>>(
    `/monthly-reports/${encodeURIComponent(reportId)}`,
  );

  return normalizeMonthlyReport(envelope.data);
}

export const REPORT_JOB_POLL_INTERVAL_MS = 2000;
export const REPORT_JOB_POLL_TIMEOUT_MS = 60_000;

/**
 * Polls GET :reportId until `isDone(report)` is true. Resolves with the fresh
 * report, or `null` when the bounded timeout elapses (or `shouldStop()` is
 * true). Transient fetch errors are tolerated until the timeout.
 */
export async function waitForMonthlyReport(
  reportId: MonthlyReportId,
  isDone: (report: MonthlyReport) => boolean,
  options: {
    intervalMs?: number;
    timeoutMs?: number;
    shouldStop?: () => boolean;
  } = {},
): Promise<MonthlyReport | null> {
  const {
    intervalMs = REPORT_JOB_POLL_INTERVAL_MS,
    timeoutMs = REPORT_JOB_POLL_TIMEOUT_MS,
    shouldStop,
  } = options;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    if (shouldStop?.()) return null;

    try {
      const fresh = await fetchMonthlyReportFromClient(reportId);
      if (isDone(fresh)) return fresh;
    } catch {
      // Transient error while polling: keep trying until the deadline.
    }
  }

  return null;
}

/**
 * POST /api/v1/monthly-reports/:reportId/submit
 * Submit to field. Client-side only (mutation).
 */
export async function submitReport(reportId: MonthlyReportId): Promise<MonthlyReport> {
  const envelope = await apiRequestFromClient<ApiEnvelope<BackendMonthlyReport>>(
    `/monthly-reports/${encodeURIComponent(reportId)}/submit`,
    { method: "POST" },
  );

  return normalizeMonthlyReport(envelope.data);
}

/**
 * GET /api/v1/monthly-reports/:reportId/pdf
 * Build the backend PDF URL. Do not navigate to this URL directly from the
 * browser; use downloadMonthlyReportPdf so the Bearer token is attached.
 */
export function getReportPdfUrl(reportId: MonthlyReportId): string {
  return `${API_BASE_URL}/monthly-reports/${encodeURIComponent(reportId)}/pdf`;
}

/**
 * Fetches a monthly report PDF with the admin JWT attached as Bearer.
 * Direct browser navigation cannot attach Authorization headers because the
 * admin token lives in an httpOnly cookie on the Next.js app origin.
 */
export function filenameFromContentDisposition(
  header: string | null | undefined,
  fallback: string,
): string {
  const parsed = readContentDispositionFilename(header);
  return isSafePdfFileName(parsed) ? parsed : fallback;
}

function readContentDispositionFilename(
  header: string | null | undefined,
): string | null {
  if (!header) return null;

  const encoded = /filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    const raw = encoded[1].trim().replace(/^"|"$/g, "");
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  const quoted = /filename\s*=\s*"([^"]+)"/i.exec(header);
  if (quoted?.[1]) return quoted[1].trim();

  const plain = /filename\s*=\s*([^;]+)/i.exec(header);
  return plain?.[1]?.trim().replace(/^"|"$/g, "") ?? null;
}

function isSafePdfFileName(value: string | null): value is string {
  return Boolean(
    value &&
      value.length <= 200 &&
      /^[A-Za-z0-9._-]+\.pdf$/i.test(value),
  );
}

export async function downloadMonthlyReportPdf(
  reportId: MonthlyReportId,
): Promise<{ blob: Blob; filename: string }> {
  const token = await getClientAuthToken();
  const headers: Record<string, string> = { Accept: "application/pdf" };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(getReportPdfUrl(reportId), { headers });
  if (!response.ok) {
    throw new Error(`No se pudo descargar el PDF (${response.status})`);
  }

  const filename = filenameFromContentDisposition(
    response.headers.get("Content-Disposition"),
    `informe-mensual-${reportId}.pdf`,
  );

  return { blob: await response.blob(), filename };
}

export async function triggerMonthlyReportPdfDownload(
  reportId: MonthlyReportId,
  filename?: string,
): Promise<void> {
  const downloaded = await downloadMonthlyReportPdf(reportId);
  const url = URL.createObjectURL(downloaded.blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename ?? downloaded.filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

// ─── Admin list ───────────────────────────────────────────────────────────────

export type AdminReportItem = {
  monthly_report_id: string;
  club_enrollment_id: string;
  month: number;
  year: number;
  status: ReportStatus;
  generated_at: string | null;
  submitted_at: string | null;
  /** Club of the report's section; null when the section has no club. Club names are not unique: group by this id. */
  club_id: number | null;
  club_name: string | null;
  club_type: string | null;
  club_type_id: number | null;
  local_field: string | null;
  local_field_id: number | null;
  submitter_name: string | null;
  member_count: number | null;
};

export type AdminReportFilters = {
  divisionId?: number;
  unionId?: number;
  clubTypeId?: number;
  localFieldId?: number;
  year?: number;
  month?: number;
  status?: string;
  page?: number;
  limit?: number;
};

export type AdminReportsPage = {
  total: number;
  page: number;
  limit: number;
  items: AdminReportItem[];
};

type AdminReportsEnvelope = {
  status: string;
  data: AdminReportsPage;
};

export function buildAdminReportsParams(
  filters: AdminReportFilters,
): Record<string, string | number | boolean | undefined> {
  const params: Record<string, string | number | boolean | undefined> = {};

  if (filters.divisionId !== undefined) params.division_id = filters.divisionId;
  if (filters.unionId !== undefined) params.union_id = filters.unionId;
  if (filters.clubTypeId !== undefined) params.club_type_id = filters.clubTypeId;
  if (filters.localFieldId !== undefined) params.local_field_id = filters.localFieldId;
  if (filters.year !== undefined) params.year = filters.year;
  if (filters.month !== undefined) params.month = filters.month;
  if (filters.status !== undefined) params.status = filters.status;
  if (filters.page !== undefined) params.page = filters.page;
  if (filters.limit !== undefined) params.limit = filters.limit;

  return params;
}

/**
 * GET /api/v1/monthly-reports/admin/list
 * Paginated multi-club report list for admins. Server-side safe.
 */
export async function listAdminReports(
  filters: AdminReportFilters,
): Promise<AdminReportsPage> {
  const params = buildAdminReportsParams(filters);

  const envelope = await apiRequest<AdminReportsEnvelope>(
    "/monthly-reports/admin/list",
    { params },
  );

  return envelope.data;
}
