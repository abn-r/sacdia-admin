import { apiRequest, apiRequestFromClient } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";
import type { AnnualComputedData, QuarterlyComputedData } from "@/lib/api/reports";

// ─── Shared shapes ────────────────────────────────────────────────────────────

export type ReportKind = "monthly" | "quarterly" | "annual";
export type PeriodicKind = Exclude<ReportKind, "monthly">;

/** Levels the backend resolves a territory to (`report-territory-scope.ts`). */
export type ScopeLevel = "all" | "coordinator" | "division" | "union" | "local_field" | "club";
export type ChildLevel = "division" | "union" | "local_field" | "club" | "section";

export type ScopeCrumb = { level: ScopeLevel; id: number; name: string };

export type DeliveryScope = {
  level: ScopeLevel;
  id: number | null;
  /** null for `all` and `coordinator`. */
  name: string | null;
  /** From the actor's root down to this territory (current included); `[]` for coordinators. */
  path: ScopeCrumb[];
  club_count: number;
  section_count: number;
};

export type ClubTypeRef = { club_type_id: number; slug: string | null; name: string };
export type NamedRef = { id: number; name: string };

export type EcclesiasticalYearRef = {
  year_id: number;
  label: string;
  start_date: string;
  end_date: string;
  active: boolean;
};

export type MonthlyCounts = {
  expected: number;
  delivered_with_data: number;
  delivered_empty: number;
  late: number;
  capture_with_data: number;
  capture_empty: number;
  not_opened: number;
  generated_early: number;
};

export type PeriodicCounts = {
  owed: number;
  complete: number;
  incomplete: number;
  not_generated: number;
  running: number;
  closed: number;
};

export type YearMonth = { year: number; month: number };

export type DeliveryPeriod = {
  kind: ReportKind;
  year: number;
  month: number | null;
  quarter: number | null;
  /** Spanish only; the panel builds its own label (`lib/reports/period.ts`). */
  label: string;
  range: { start: string; end: string };
  months: YearMonth[];
  cut_at: string | null;
  at_year_close: boolean;
  state: "capture" | "delivered" | "running" | "closed";
  months_elapsed: number;
  months_total: number;
  closes_at: string | null;
  finalized_at: string | null;
};

export type DeliveryChild<C> = {
  level: ChildLevel;
  id: number;
  name: string;
  club_count: number;
  section_count: number;
  club_types: ClubTypeRef[];
  operates: boolean;
  counts: C;
};

export type DeliverySummary<C = MonthlyCounts | PeriodicCounts> = {
  as_of: string;
  ecclesiastical_year: EcclesiasticalYearRef;
  period: DeliveryPeriod;
  scope: DeliveryScope;
  totals: C;
  children: DeliveryChild<C>[];
};

export type MonthlySummary = DeliverySummary<MonthlyCounts>;
export type PeriodicSummary = DeliverySummary<PeriodicCounts>;

// ─── Rows ─────────────────────────────────────────────────────────────────────

type SectionRefs = {
  club_section_id: number;
  club: { club_id: number; name: string } | null;
  club_type: ClubTypeRef | null;
  local_field: NamedRef | null;
  union: NamedRef | null;
};

export type MonthlyVisibleState = "delivered" | "empty" | "capture" | "late";
export type CaptureKind = "not_opened" | "generated" | "with_data" | "empty";
export type LateReason = "enrollment_pending" | "year_closed";
export type DeliveredVia = "cut" | "year_end" | "manual" | "user";

export type MonthlyDeliveryRow = SectionRefs & {
  enrollment_status: string | null;
  /** False when the section is not enrolled: listed, but outside every total. */
  counts_in_totals: boolean;
  monthly_report_id: string | null;
  status: "draft" | "generated" | "submitted" | null;
  state: MonthlyVisibleState;
  capture_kind: CaptureKind | null;
  has_club_data: boolean;
  cut_at: string | null;
  at_year_close: boolean;
  days_late: number | null;
  late_reason: LateReason | null;
  delivered_at: string | null;
  delivered_via: DeliveredVia | null;
  member_count: number | null;
  activities_count: number | null;
};

export type PeriodicDeliveryRow = SectionRefs & {
  report_id: string | null;
  status: "running" | "closed" | null;
  months_total: number;
  months_elapsed: number;
  months_submitted: number;
  months_late: YearMonth[];
  months_in_capture: YearMonth[];
  closing_balance: number | null;
  calculated_at: string | null;
  finalized_at: string | null;
  recalculated_at: string | null;
  at_year_close: boolean;
};

export type DeliveryPage<R> = { total: number; page: number; limit: number; items: R[] };

// ─── Details ──────────────────────────────────────────────────────────────────

export type MonthlySectionSystem = {
  source: "snapshot" | "live";
  member_count: number;
  meeting_days: string | null;
  finances: {
    income: number;
    expenses: number;
    balance: number;
    total_balance: number;
    transactions: number;
  } | null;
  activities: { name: string; type: string | null; date: string | null }[];
  honors: {
    started: number;
    completed: number;
    items: { honor_name: string; user_name: string; validated: boolean }[];
  };
  directiva: { name: string; role: string }[];
};

/** What the club's board captured for the month (`monthly_report_manual_data`). */
export type MonthlyClubData = {
  planning_meetings: number;
  parent_meetings: number;
  youth_council_attendance: number;
  church_board_attendance: number;
  soul_target: number;
  unbaptized_members: number;
  bible_studies_receiving: number;
  has_weekly_bible_instruction: boolean;
  bible_studies_given: boolean;
  literature_distributed: boolean;
  baptized_this_month: number;
  total_baptized: number;
  club_participation_description: string | null;
  community_service_description: string | null;
  certificates_delivered: boolean;
  members_have_booklet: boolean;
  booklet_requirements_signed: boolean;
};

export type MonthlySectionReport = {
  row: MonthlyDeliveryRow;
  section: {
    club: { club_id: number; name: string } | null;
    club_type: ClubTypeRef | null;
    local_field: NamedRef | null;
    union: NamedRef | null;
    siblings: { club_section_id: number; club_type: { club_type_id: number; name: string } | null }[];
  };
  system: MonthlySectionSystem | null;
  club_data: MonthlyClubData | null;
};

export type PeriodicMonthState = "delivered" | "empty" | "late" | "capture" | "not_started";

export type PeriodicSectionReport = {
  row: PeriodicDeliveryRow;
  months: {
    year: number;
    month: number;
    state: PeriodicMonthState;
    delivered_at: string | null;
    days_late: number | null;
    cut_at: string | null;
  }[];
  report: {
    report_id: string;
    status: "running" | "closed";
    computed_data: QuarterlyComputedData | AnnualComputedData | null;
  } | null;
};

export type GenerateMissingResult = { created: number; skipped: number; failed: number };

/** A month a club section owes, in the board's states. */
export type ClubDeliveryMonth = {
  year: number;
  month: number;
  state: PeriodicMonthState | "closed_undelivered";
  capture_kind: CaptureKind | null;
  late_reason: LateReason | null;
  delivered_at: string | null;
  days_late: number;
  cut_at: string;
  monthly_report_id: string | null;
  status: string | null;
  has_club_data: boolean;
};

export type ClubDeliverySection = {
  club_section_id: number;
  club_type: ClubTypeRef | null;
  /** Only the months the section owes; a month it does not owe is absent. */
  months: ClubDeliveryMonth[];
};

export type ClubDeliveryYear = {
  ecclesiastical_year: EcclesiasticalYearRef;
  sections: ClubDeliverySection[];
};

export type ClubDelivery = { club_id: number; as_of: string; years: ClubDeliveryYear[] };

// ─── Queries ──────────────────────────────────────────────────────────────────

export type DeliveryPeriodQuery =
  | { kind: "monthly"; year: number; month: number }
  | { kind: "quarterly"; ecclesiastical_year_id?: number; quarter?: number }
  | { kind: "annual"; ecclesiastical_year_id?: number };

export type DeliveryQuery = DeliveryPeriodQuery & { scope?: string; club_type_id?: number };
export type DeliverySectionsQuery = DeliveryQuery & {
  view?: "all" | "attention";
  page?: number;
  limit?: number;
};

type Params = Record<string, string | number | undefined>;

function toParams(query: Record<string, unknown>): Params {
  const params: Params = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params[key] = typeof value === "number" ? value : String(value);
  }
  return params;
}

/** GET /reports/delivery/summary (server and client). */
export async function getDeliverySummary<C extends MonthlyCounts | PeriodicCounts>(
  query: DeliveryQuery,
): Promise<DeliverySummary<C>> {
  const res = await apiRequest<unknown>("/reports/delivery/summary", { params: toParams(query) });
  return unwrapApiData<DeliverySummary<C>>(res);
}

/** GET /reports/delivery/sections (server and client). */
export async function listDeliverySections<R extends MonthlyDeliveryRow | PeriodicDeliveryRow>(
  query: DeliverySectionsQuery,
): Promise<DeliveryPage<R>> {
  const res = await apiRequest<unknown>("/reports/delivery/sections", { params: toParams(query) });
  return unwrapApiData<DeliveryPage<R>>(res);
}

/** GET /monthly-reports/sections/:sectionId/:year/:month */
export async function getMonthlySectionReport(
  sectionId: number,
  year: number,
  month: number,
): Promise<MonthlySectionReport> {
  const res = await apiRequest<unknown>(`/monthly-reports/sections/${sectionId}/${year}/${month}`);
  return unwrapApiData<MonthlySectionReport>(res);
}

/** POST …/deliver: generates the late month with what the system has and delivers it. */
export async function deliverLateMonthly(
  sectionId: number,
  year: number,
  month: number,
): Promise<MonthlyDeliveryRow> {
  const res = await apiRequestFromClient<unknown>(
    `/monthly-reports/sections/${sectionId}/${year}/${month}/deliver`,
    { method: "POST" },
  );
  return unwrapApiData<MonthlyDeliveryRow>(res);
}

/**
 * GET /reports/delivery/club/:clubId — the monthly delivery of the club's
 * sections per ecclesiastical year, computed like the Reportes board.
 */
export async function getClubDelivery(clubId: number, ecclesiasticalYearId?: number): Promise<ClubDelivery> {
  const res = await apiRequest<unknown>(`/reports/delivery/club/${clubId}`, {
    params: toParams({ ecclesiastical_year_id: ecclesiasticalYearId }),
  });
  return unwrapApiData<ClubDelivery>(res);
}

export type PeriodicSectionQuery = {
  kind: PeriodicKind;
  ecclesiastical_year_id?: number;
  quarter?: number;
};

/** GET /reports/periodic/sections/:sectionId */
export async function getPeriodicSectionReport(
  sectionId: number,
  query: PeriodicSectionQuery,
): Promise<PeriodicSectionReport> {
  const res = await apiRequest<unknown>(`/reports/periodic/sections/${sectionId}`, {
    params: toParams(query),
  });
  return unwrapApiData<PeriodicSectionReport>(res);
}

export type GenerateMissingPayload = {
  kind: PeriodicKind;
  ecclesiastical_year_id: number;
  quarter?: number;
  scope?: string;
};

/** POST /reports/periodic/generate-missing */
export async function generateMissingPeriodic(
  payload: GenerateMissingPayload,
): Promise<GenerateMissingResult> {
  const res = await apiRequestFromClient<unknown>("/reports/periodic/generate-missing", {
    method: "POST",
    body: payload,
  });
  return unwrapApiData<GenerateMissingResult>(res);
}
