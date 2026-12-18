import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { errorStateFromError } from "@/lib/api/error-state";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import {
  getCronRuns,
  getCronRunsHistory,
  getHealthDetails,
  getJobsOverview,
  getOpenCronAlerts,
  listCronJobs,
} from "@/lib/api/analytics";
import type { Block } from "@/lib/system/system-model";
import {
  HISTORY_PAGE_SIZE,
  SYSTEM_JOBS_PATH,
  parseCronHistoryFilters,
} from "@/lib/system/system-view";
import { SystemScreen } from "./_components/system-screen";

export const revalidate = 0;

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.system");
  return { title: t("title") };
}

/** One block of the page: its own failure never blanks the others. */
function toBlock<T>(result: PromiseSettledResult<T>, label: string): Block<T> {
  if (result.status === "fulfilled") return { ok: true, data: result.value };
  console.error(`[SystemPage] Failed to load ${label}:`, result.reason);
  return { ok: false, error: errorStateFromError(result.reason) };
}

export default async function SystemJobsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireAdminUser();
  // The layout hides a forbidden page, but it renders in parallel with it:
  // stop here so the page does not call the API for nothing.
  if (!canAccessDashboardPath(user, SYSTEM_JOBS_PATH)) {
    return <PageAccessForbidden />;
  }

  const filters = parseCronHistoryFilters(await searchParams);
  const now = new Date().toISOString();

  const [overview, runs, catalog, alerts, health, history] = await Promise.allSettled([
    getJobsOverview(),
    getCronRuns(),
    listCronJobs(),
    getOpenCronAlerts(),
    getHealthDetails(),
    getCronRunsHistory({
      job_name: filters.job_name,
      status: filters.status,
      since: filters.since,
      until: filters.until,
      page: filters.page,
      limit: HISTORY_PAGE_SIZE,
    }),
  ]);

  return (
    <SystemScreen
      now={now}
      overview={toBlock(overview, "queues")}
      runs={toBlock(runs, "cron runs")}
      catalog={toBlock(catalog, "cron catalog")}
      alerts={toBlock(alerts, "cron alerts")}
      health={toBlock(health, "health")}
      history={toBlock(history, "cron history")}
      filters={filters}
    />
  );
}
