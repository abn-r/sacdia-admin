/**
 * URL contract of the Sistema screen: one page, no tabs. The run history keeps
 * its filters in the same query (`job_name`, `status`, `page`). Pure helpers so
 * the server page, the client history block and the legacy `/history` redirect agree.
 */
export const CRON_HISTORY_STATUSES = ["completed", "failed", "skipped", "running"] as const;
export type CronHistoryStatus = (typeof CRON_HISTORY_STATUSES)[number];

export const SYSTEM_JOBS_PATH = "/dashboard/system/jobs";
/** Rows of the history block per page. */
export const HISTORY_PAGE_SIZE = 10;
/** Id of the history section: «Ver todas sus ejecuciones» scrolls to it. */
export const HISTORY_ANCHOR = "historial";

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  const trimmed = v?.trim();
  return trimmed ? trimmed : undefined;
}

export type CronHistoryFilters = {
  job_name?: string;
  status?: CronHistoryStatus;
  since?: string;
  until?: string;
  page: number;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function parseCronHistoryFilters(params: RawParams): CronHistoryFilters {
  const jobName = first(params.job_name);
  const status = first(params.status);
  const since = first(params.since);
  const until = first(params.until);
  const pageNumber = Number.parseInt(first(params.page) ?? "1", 10);
  return {
    ...(jobName && jobName !== "all" ? { job_name: jobName } : {}),
    ...(status && (CRON_HISTORY_STATUSES as readonly string[]).includes(status)
      ? { status: status as CronHistoryStatus }
      : {}),
    ...(since && DATE_ONLY.test(since) ? { since } : {}),
    ...(until && DATE_ONLY.test(until) ? { until } : {}),
    page: Number.isFinite(pageNumber) && pageNumber >= 1 ? pageNumber : 1,
  };
}

export function buildSystemHref(filters?: Partial<CronHistoryFilters>): string {
  const qs = new URLSearchParams();
  if (filters) {
    if (filters.job_name) qs.set("job_name", filters.job_name);
    if (filters.status) qs.set("status", filters.status);
    if (filters.since) qs.set("since", filters.since);
    if (filters.until) qs.set("until", filters.until);
    if (filters.page && filters.page > 1) qs.set("page", String(filters.page));
  }
  const s = qs.toString();
  return s ? `${SYSTEM_JOBS_PATH}?${s}` : SYSTEM_JOBS_PATH;
}

/** Target of the old `/dashboard/system/jobs/history?...` links: the history block, same filters. */
export function legacyHistoryHref(params: RawParams): string {
  return `${buildSystemHref(parseCronHistoryFilters(params))}#${HISTORY_ANCHOR}`;
}
