import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

// The ecclesiastical year closes by itself at 00:00 of the day after its
// `end_date` (backend `YearEndCronService`): these routes only read its state
// and the record of past closings (`year-end.controller.ts`).

export type YearEndState = "open" | "closing" | "closed" | "no_year";

export type YearEndYear = {
  year_id: number;
  label: string;
  start_date: string;
  end_date: string;
  active: boolean;
};

export type YearEndNextYear = { year_id: number; label: string; start_date: string };

export type YearEndScope = { clubs: number; local_fields: number; unions: number };

export type YearEndCloseMonthReports = {
  /** Drafts with club data. */
  with_data: number;
  /** Drafts without club data. */
  without_data: number;
  /** Active enrollments without a report for the closing month: the system creates it. */
  not_opened: number;
  /** Already generated or delivered. */
  generated: number;
};

export type YearEndPreview = {
  enrollments: number;
  active: number;
  pending_review: number;
  folders: number;
  folders_unevaluated: number;
  close_month_reports: YearEndCloseMonthReports;
  late_earlier: number;
  annual_to_freeze: number;
  quarter_to_freeze: { quarter: number; count: number };
  finance_clubs: number;
  investitures: number;
  membership_requests: number;
  class_validations: number;
  insurance_proofs: number;
  successions: number;
  closed_undelivered: number;
};

export type YearEndTotals = {
  enrollments: number;
  pending_review: number;
  folders_unevaluated: number;
  not_opened: number;
  late: number;
  investitures: number;
};

export type YearEndBreakdownField = { id: number; name: string; totals: YearEndTotals };

export type YearEndBreakdownUnion = {
  union: { id: number; name: string };
  is_actor_anchor: boolean;
  totals: YearEndTotals;
  local_fields: YearEndBreakdownField[];
};

export type YearEndBlockerKey = "not_opened" | "late" | "no_data" | "folders" | "investitures" | "enrollments";

export type YearEndBlocker = {
  key: YearEndBlockerKey;
  count: number;
  /** Calendar month (1–12) of the closing month for the monthly blockers; null otherwise. */
  month: number | null;
};

export type YearEndStepKey =
  | "member_of_month"
  | "monthly_reports"
  | "periodic_reports"
  | "finance_period"
  | "commit"
  | "notices";

export type YearEndStepStatus = "pending" | "done" | "failed";

export type YearEndStepFailure = { ref: string; reason: string };

export type YearEndStep = {
  key: YearEndStepKey;
  status: YearEndStepStatus;
  attempts: number;
  counts: Record<string, number>;
  failures: YearEndStepFailure[];
  finished_at: string | null;
};

export type YearEndClosureStatus = "running" | "completed" | "failed";

export type YearEndClosure = {
  started_at: string;
  finished_at: string | null;
  status: YearEndClosureStatus;
  actor_kind: string;
  steps: YearEndStep[];
  next_year_activated_at: string | null;
  late_left: { count: number; month: { year: number; month: number } };
};

/** GET /year-end/overview */
export type YearEndOverview = {
  state: YearEndState;
  year: YearEndYear | null;
  /** Instant the year closes: 00:00 of the day after `end_date`, Mexico City time. */
  closes_at: string | null;
  /** Whole days until `end_date` (0 on the last day). */
  days_left: number | null;
  next_year: YearEndNextYear | null;
  scope: YearEndScope;
  preview: YearEndPreview | null;
  breakdown: YearEndBreakdownUnion[];
  blockers: YearEndBlocker[];
  closure: YearEndClosure | null;
};

/** One row of GET /year-end/closures, newest year first. */
export type YearEndClosureItem = {
  year_id: number;
  label: string;
  closed_at: string | null;
  actor_kind: string;
  totals: { enrollments: number; folders: number; reports_delivered: number; undelivered: number };
  status: YearEndClosureStatus;
};

/** GET /year-end/overview: the year on screen (by default the one that ended without closing, or today's). */
export async function getYearEndOverview(yearId?: number): Promise<YearEndOverview> {
  const res = await apiRequest<unknown>("/year-end/overview", {
    params: yearId ? { ecclesiastical_year_id: yearId } : undefined,
  });
  return unwrapApiData<YearEndOverview>(res);
}

/** GET /year-end/closures */
export async function listYearEndClosures(): Promise<YearEndClosureItem[]> {
  const res = await apiRequest<unknown>("/year-end/closures");
  const data = unwrapApiData<{ items?: YearEndClosureItem[] } | null>(res);
  return Array.isArray(data?.items) ? data.items : [];
}
