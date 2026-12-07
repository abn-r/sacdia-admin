import {
  API_BASE_URL,
  apiRequest,
  apiRequestFromClient,
  getClientAuthToken,
} from "@/lib/api/client";
import { filenameFromContentDisposition } from "@/lib/api/monthly-reports";
import { unwrapApiData } from "@/lib/api/unwrap";

/** The section a periodic report belongs to: one report per club section. */
export type PeriodicReportSection = {
  club_section_id: number;
  club_type: { name: string };
};

export type AnnualReport = {
  annual_report_id: number;
  club_id: number;
  club_section_id: number;
  club_section?: PeriodicReportSection | null;
  ecclesiastical_year_id: number;
  status?: string | null;
  created_at?: string | null;
  finalized_at?: string | null;
  ecclesiastical_year?: {
    year_id: number;
    start_date?: string;
    end_date?: string;
  } | null;
  finalized_by_user?: {
    user_id: string;
    name?: string | null;
    paternal_last_name?: string | null;
  } | null;
};

export type QuarterlyReport = {
  quarterly_report_id: number;
  club_id: number;
  club_section_id: number;
  club_section?: PeriodicReportSection | null;
  /** Calendar year of the quarter. Quarterly reports have no ecclesiastical year. */
  year?: number | null;
  quarter?: number | null;
  status?: string | null;
  created_at?: string | null;
  submitted_at?: string | null;
  /** When the daily cron (or an admin) closed it. */
  finalized_at?: string | null;
};

/** One row per section and period. `sectionId` narrows the list to one section. */
export async function listClubAnnualReports(clubId: number, sectionId?: number) {
  const payload = await apiRequest<unknown>(`/clubs/${clubId}/annual-reports`, {
    params: sectionId ? { sectionId } : undefined,
  });
  return unwrapApiData<AnnualReport[]>(payload);
}

export async function listClubQuarterlyReports(clubId: number, year?: number, sectionId?: number) {
  const payload = await apiRequest<unknown>(`/clubs/${clubId}/quarterly-reports`, {
    params: year || sectionId ? { ...(year ? { year } : {}), ...(sectionId ? { sectionId } : {}) } : undefined,
  });
  return unwrapApiData<QuarterlyReport[]>(payload);
}

/** A club section as the club monthly list sends it. */
export type ClubMonthlySection = {
  club_section_id: number;
  active: boolean;
  /** ISO timestamp: months before it say the section did not exist yet. */
  created_at: string;
};

/**
 * One monthly report of a club section. `submitted` is delivered: closing the
 * month delivers it on the club's behalf, nobody sends it by hand.
 */
export type ClubMonthlyReport = {
  monthly_report_id: string;
  club_section_id: number;
  month: number;
  year: number;
  status: "draft" | "generated" | "submitted" | string;
  generated_at: string | null;
  submitted_at: string | null;
  /** The club saved data in the app; false = closed with blank fields. */
  has_club_data: boolean;
};

export type ClubMonthlyReports = {
  sections: ClubMonthlySection[];
  reports: ClubMonthlyReport[];
};

/** GET /clubs/:clubId/monthly-reports */
export async function listClubMonthlyReports(clubId: number) {
  const payload = await apiRequest<unknown>(`/clubs/${clubId}/monthly-reports`);
  return unwrapApiData<ClubMonthlyReports>(payload);
}

// ─── Admin quarterly / annual reports ─────────────────────────────────────────

/**
 * draft = En curso (period open or within the grace; data is live),
 * finalized = Cerrado (frozen by the daily cron; never changes).
 */
export type PeriodicReportStatus = "draft" | "finalized";

export type PeriodicReportClub = {
  club_id: number;
  name: string;
  churches?: { name?: string | null } | null;
  districts?: { name?: string | null } | null;
};

export type PeriodicReportFinalizer = {
  user_id: string;
  name?: string | null;
  paternal_last_name?: string | null;
};

export type ReportDirectivaMember = {
  role?: string | null;
  user_id?: string | null;
  name?: string | null;
};

export type ReportYearMonth = { year: number; month: number };

/** Free text taken from each submitted monthly report: one entry per month. */
export type ReportMonthlyText = { year: number; month: number; text: string }[];

/**
 * Figures shared by quarterly and annual `computed_data`. Computed from the
 * submitted monthly reports of the period; every key may be missing in old rows.
 */
export type PeriodicComputedBase = {
  member_count?: number | null;
  directiva?: ReportDirectivaMember[] | null;
  honors?: { started?: number | null; completed?: number | null } | null;
  activities?: { total?: number | null } | null;
  /** The section the report is about. Missing in rows computed before per-section reports. */
  section?: { club_section_id: number; club_type_id: number; name: string } | null;
  /**
   * Months of the period that apply to the section (it had a monthly report
   * in them, or already existed). Missing in old rows: every month applies.
   */
  months_applicable?: ReportYearMonth[] | null;
  finances?: {
    /** Cash on hand at the start of the period. Missing in old rows. */
    opening_balance?: number | null;
    /** Income of the period. */
    income?: number | null;
    expenses?: number | null;
    /** Net result of the period. */
    balance?: number | null;
    /** Cumulative balance at the end of the period. */
    total_balance?: number | null;
    transactions?: number | null;
  } | null;
};

export type QuarterlyMonthlyData = {
  months_submitted?: number | null;
  months_covered?: ReportYearMonth[] | null;
  planning_meetings?: number | null;
  parent_meetings?: number | null;
  youth_council_attendance?: number | null;
  church_board_attendance?: number | null;
  soul_target?: number | null;
  baptized_this_quarter?: number | null;
  club_participation_description?: ReportMonthlyText | null;
  community_service_description?: ReportMonthlyText | null;
  certificates_delivered?: boolean | null;
  camporees_attended?: number | null;
};

export type AnnualMonthlyData = {
  months_submitted?: number | null;
  months_covered?: ReportYearMonth[] | null;
  planning_meetings?: number | null;
  parent_meetings?: number | null;
  baptized_this_year?: number | null;
  total_baptized?: number | null;
  /** Always null for now (no source). */
  annual_achievements_description?: ReportMonthlyText | null;
  community_service_description?: ReportMonthlyText | null;
  /** Always null for now (no source). */
  all_investitures_completed?: boolean | null;
  camporees_attended?: number | null;
};

export type QuarterlyComputedData = PeriodicComputedBase & {
  quarter_label?: string | null;
  year?: number | null;
  quarter?: number | null;
  months_in_quarter?: number[] | null;
  missionary?: { baptized_this_quarter?: number | null } | null;
  /** Old rows may lack it. */
  monthly_data?: QuarterlyMonthlyData | null;
};

export type AnnualComputedData = PeriodicComputedBase & {
  ecclesiastical_year_id?: number | null;
  year_label?: string | null;
  months_reported?: number | null;
  missionary?: { baptized_total?: number | null } | null;
  top_achievers?:
    | { user_id?: string | null; name?: string | null; honors_count?: number | null }[]
    | null;
  /** Old rows may lack it. */
  monthly_data?: AnnualMonthlyData | null;
};

type PeriodicReportBase = {
  club_id: number;
  club_section_id: number;
  club_section?: PeriodicReportSection | null;
  status: PeriodicReportStatus | string;
  auto_generated_at?: string | null;
  finalized_at?: string | null;
  finalized_by?: string | null;
  pdf_url?: string | null;
  created_at?: string | null;
  modified_at?: string | null;
  club?: PeriodicReportClub | null;
  finalized_by_user?: PeriodicReportFinalizer | null;
};

export type AdminQuarterlyReport = PeriodicReportBase & {
  quarterly_report_id: number;
  year: number;
  quarter: number;
  computed_data?: QuarterlyComputedData | null;
};

export type AdminAnnualReport = PeriodicReportBase & {
  annual_report_id: number;
  ecclesiastical_year_id: number;
  ecclesiastical_year?: {
    year_id: number;
    start_date?: string | null;
    end_date?: string | null;
  } | null;
  computed_data?: AnnualComputedData | null;
};

export type PeriodicReportsPage<T> = {
  total: number;
  page: number;
  limit: number;
  items: T[];
};

export type AdminQuarterlyReportFilters = {
  clubId?: number;
  clubSectionId?: number;
  year?: number;
  quarter?: number;
  status?: string;
  page?: number;
  limit?: number;
};

export type AdminAnnualReportFilters = {
  clubId?: number;
  clubSectionId?: number;
  ecclesiasticalYearId?: number;
  status?: string;
  page?: number;
  limit?: number;
};

export const PERIODIC_REPORT_STATUSES: readonly PeriodicReportStatus[] = [
  "draft",
  "finalized",
];

/** Narrows a free-form `status` query param to a value the backend accepts. */
export function parsePeriodicReportStatus(
  value: string | null | undefined,
): PeriodicReportStatus | undefined {
  return PERIODIC_REPORT_STATUSES.find((status) => status === value);
}

export const REPORT_QUARTERS = [1, 2, 3, 4] as const;

/** "2025-2026" (or "2026" when the ecclesiastical year starts and ends in the same year). */
export function ecclesiasticalYearLabel(
  year:
    | { start_date?: string | null; end_date?: string | null }
    | null
    | undefined,
): string | null {
  const start = year?.start_date?.slice(0, 4);
  const end = year?.end_date?.slice(0, 4);
  if (!start) return null;
  return end && end !== start ? `${start}-${end}` : start;
}

/** "Ana García" from the `finalized_by_user` relation; null when missing. */
export function formatReportFinalizerName(
  user: PeriodicReportFinalizer | null | undefined,
): string | null {
  const name = [user?.name, user?.paternal_last_name]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return name || null;
}

function compactParams(
  params: Record<string, string | number | undefined>,
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") out[key] = value;
  }
  return out;
}

// ── Quarterly ────────────────────────────────────────────────────────────────

/** GET /admin/quarterly-reports — paginated, scoped by the actor's territory. */
export async function listAdminQuarterlyReports(
  filters: AdminQuarterlyReportFilters = {},
): Promise<PeriodicReportsPage<AdminQuarterlyReport>> {
  const payload = await apiRequest<unknown>("/admin/quarterly-reports", {
    params: compactParams({
      clubId: filters.clubId,
      clubSectionId: filters.clubSectionId,
      year: filters.year,
      quarter: filters.quarter,
      status: filters.status,
      page: filters.page,
      limit: filters.limit,
    }),
  });
  return unwrapApiData<PeriodicReportsPage<AdminQuarterlyReport>>(payload);
}

/** GET /admin/quarterly-reports/:id */
export async function getAdminQuarterlyReport(id: number | string): Promise<AdminQuarterlyReport> {
  const payload = await apiRequest<unknown>(`/admin/quarterly-reports/${encodeURIComponent(String(id))}`);
  return unwrapApiData<AdminQuarterlyReport>(payload);
}

/**
 * POST /admin/quarterly-reports/generate. Creates the draft when missing and
 * computes it (already closed when the period is past its grace);
 * an existing report comes back unchanged.
 * Client-side only (mutation).
 */
export async function generateQuarterlyReport(input: {
  clubSectionId: number;
  year: number;
  quarter: number;
}): Promise<AdminQuarterlyReport> {
  const payload = await apiRequestFromClient<unknown>("/admin/quarterly-reports/generate", {
    method: "POST",
    body: { club_section_id: input.clubSectionId, year: input.year, quarter: input.quarter },
  });
  return unwrapApiData<AdminQuarterlyReport>(payload);
}

/**
 * POST /admin/quarterly-reports/:id/regenerate — global super-admin / admin
 * only. Recomputes even a closed report and keeps its status. Client-side only.
 */
export async function regenerateQuarterlyReport(id: number): Promise<AdminQuarterlyReport> {
  const payload = await apiRequestFromClient<unknown>(`/admin/quarterly-reports/${id}/regenerate`, {
    method: "POST",
  });
  return unwrapApiData<AdminQuarterlyReport>(payload);
}

// ── Annual ───────────────────────────────────────────────────────────────────

/** GET /admin/annual-reports — paginated, scoped by the actor's territory. */
export async function listAdminAnnualReports(
  filters: AdminAnnualReportFilters = {},
): Promise<PeriodicReportsPage<AdminAnnualReport>> {
  const payload = await apiRequest<unknown>("/admin/annual-reports", {
    params: compactParams({
      clubId: filters.clubId,
      clubSectionId: filters.clubSectionId,
      ecclesiasticalYearId: filters.ecclesiasticalYearId,
      status: filters.status,
      page: filters.page,
      limit: filters.limit,
    }),
  });
  return unwrapApiData<PeriodicReportsPage<AdminAnnualReport>>(payload);
}

/** GET /admin/annual-reports/:id */
export async function getAdminAnnualReport(id: number | string): Promise<AdminAnnualReport> {
  const payload = await apiRequest<unknown>(`/admin/annual-reports/${encodeURIComponent(String(id))}`);
  return unwrapApiData<AdminAnnualReport>(payload);
}

/**
 * POST /admin/annual-reports/generate. Creates the draft when missing and
 * computes it (already closed when the period is past its grace);
 * an existing report comes back unchanged.
 * Client-side only (mutation).
 */
export async function generateAnnualReport(input: {
  clubSectionId: number;
  ecclesiasticalYearId: number;
}): Promise<AdminAnnualReport> {
  const payload = await apiRequestFromClient<unknown>("/admin/annual-reports/generate", {
    method: "POST",
    body: { club_section_id: input.clubSectionId, ecclesiastical_year_id: input.ecclesiasticalYearId },
  });
  return unwrapApiData<AdminAnnualReport>(payload);
}

/**
 * POST /admin/annual-reports/:id/regenerate — global super-admin / admin
 * only. Recomputes even a closed report and keeps its status. Client-side only.
 */
export async function regenerateAnnualReport(id: number): Promise<AdminAnnualReport> {
  const payload = await apiRequestFromClient<unknown>(`/admin/annual-reports/${id}/regenerate`, {
    method: "POST",
  });
  return unwrapApiData<AdminAnnualReport>(payload);
}

// ── PDF ──────────────────────────────────────────────────────────────────────

/**
 * Fetches the report PDF with the admin JWT as Bearer (the token lives in an
 * httpOnly cookie, so a plain link cannot authenticate) and saves it under the
 * filename the server sent in Content-Disposition.
 */
async function downloadAdminReportPdf(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const token = await getClientAuthToken();
  const headers: Record<string, string> = { Accept: "application/pdf" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (!response.ok) {
    throw new Error(`No se pudo descargar el PDF (${response.status})`);
  }

  const filename = filenameFromContentDisposition(
    response.headers.get("Content-Disposition"),
    fallbackFilename,
  );
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** GET /admin/quarterly-reports/:id/pdf */
export function triggerQuarterlyReportPdfDownload(id: number): Promise<void> {
  return downloadAdminReportPdf(
    `/admin/quarterly-reports/${id}/pdf`,
    `informe-trimestral-${id}.pdf`,
  );
}

/** GET /admin/annual-reports/:id/pdf */
export function triggerAnnualReportPdfDownload(id: number): Promise<void> {
  return downloadAdminReportPdf(
    `/admin/annual-reports/${id}/pdf`,
    `informe-anual-${id}.pdf`,
  );
}

/**
 * GET /clubs/:clubId/{annual,quarterly}-reports/:id/pdf — the club route, for
 * actors who read a club's reports without the global report screens (the
 * district pastor).
 */
export function triggerClubReportPdfDownload(
  clubId: number,
  kind: "annual" | "quarterly",
  id: number,
): Promise<void> {
  return downloadAdminReportPdf(
    `/clubs/${clubId}/${kind}-reports/${id}/pdf`,
    `informe-${kind === "annual" ? "anual" : "trimestral"}-${id}.pdf`,
  );
}

/**
 * GET /clubs/:clubId/monthly-reports/:id/pdf — the club route for the
 * district pastor, who reads the club's reports without the report screens.
 */
export function triggerClubMonthlyReportPdfDownload(
  clubId: number,
  reportId: string,
): Promise<void> {
  return downloadAdminReportPdf(
    `/clubs/${clubId}/monthly-reports/${encodeURIComponent(reportId)}/pdf`,
    `informe-mensual-${reportId}.pdf`,
  );
}
