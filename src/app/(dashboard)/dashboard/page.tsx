import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";

import { HomeHeader } from "@/components/dashboard/home-header";
import { HomeProgressBandLoader } from "@/components/dashboard/home-progress-band-loader";
import { HomePastorView, HomeView, type HomeQueuesBlock } from "@/components/dashboard/home-view";
import { OperationsDashboardError } from "@/components/dashboard/operations-dashboard-error";
import type { HomeClubRow } from "@/components/dashboard/home-clubs-table";
import { ApiError } from "@/lib/api/client";
import { toApiErrorInfo } from "@/lib/api/error-code";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  buildDashboardHref,
  buildDrillDownQuery,
  buildResetScopeQuery,
  fetchOperationsDashboard,
  parseOperationsDashboardSearchParams,
  type OperationsDashboardData,
  type OperationsDashboardQuery,
} from "@/lib/api/operations-dashboard";
import { fetchReviewQueueCounts } from "@/lib/api/review-queues";
import { loadProgressCatalogs, resolveYear } from "@/lib/annual-rankings/load-progress-page-data";
import type { PageHeaderBreadcrumb } from "@/components/shared/page-header";
import { isPastorOnlyUser } from "@/lib/auth/permission-utils";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";
import { buildHomeQueues } from "@/lib/dashboard/home-queues";
import { progressNodeForScope } from "@/lib/dashboard/home-progress";
import { firstAccessibleHref, rankClubs, resolveHomeMode } from "@/lib/dashboard/operations-home";
import { calendarMonthName, formatDateTime, SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LEVEL_DEPTH = { all: 0, division: 1, union: 2, local_field: 3 } as const;

async function loadQueues(user: AuthUser): Promise<HomeQueuesBlock> {
  try {
    const { counts, oldest } = await fetchReviewQueueCounts({ includeOldest: true });
    return {
      ok: true,
      data: buildHomeQueues({
        counts,
        oldest,
        canOpen: (href) => firstAccessibleHref(user, [href]) !== undefined,
        verifyOnlyMembership: !canCapability(user, "requests-membership", "approve"),
      }),
    };
  } catch (error) {
    return { ok: false, error: errorStateFromError(error) };
  }
}

/** «2026», or «2025–2026» when the ecclesiastical year spans two calendar years. */
function yearLabelOf(data: OperationsDashboardData): string {
  const { start_date: start, end_date: end } = data.meta.period.ecclesiastical_year;
  const from = start.slice(0, 4);
  const to = end.slice(0, 4);
  return from === to ? from : `${from}–${to}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboardHub.home");
  return { title: t("title") };
}

export default async function DashboardHomePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();

  // The pastor reads only his queue counts: the dashboard does not open to him (R5).
  if (isPastorOnlyUser(user)) {
    const [queues, catalogs] = await Promise.all([loadQueues(user), loadProgressCatalogs()]);
    const year = catalogs.ok ? resolveYear(catalogs.data.years) : null;
    return (
      <HomePastorView
        header={{ yearLabel: year?.name }}
        queues={queues}
        clubsHref={firstAccessibleHref(user, ["/dashboard/clubs"]) ?? null}
      />
    );
  }

  const query = parseOperationsDashboardSearchParams(await searchParams);
  const [dashboard, queues] = await Promise.all([
    fetchOperationsDashboard(query).then(
      (data) => ({ ok: true as const, data }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
    loadQueues(user),
  ]);

  if (!dashboard.ok) {
    if (!(dashboard.error instanceof ApiError)) throw dashboard.error;
    return (
      <div className="space-y-6">
        <HomeHeader />
        <OperationsDashboardError error={toApiErrorInfo(dashboard.error)} />
      </div>
    );
  }

  return renderHome(user, query, dashboard.data, queues);
}

async function renderHome(
  user: AuthUser,
  query: OperationsDashboardQuery,
  data: OperationsDashboardData,
  queues: HomeQueuesBlock,
) {
  const locale = await getLocale();
  const t = await getTranslations("dashboardHub.home");
  const { scope, period } = data.meta;
  const reporting = period.reporting_month;
  const monthLabel = reporting ? calendarMonthName(reporting.month, locale) : null;
  const root = resolveAdminTerritoryScope(user).level;
  const drilled = Boolean(query.division_id || query.union_id || query.local_field_id);

  const headerScopeName =
    scope.level === "all"
      ? t("context.allSystem")
      : scope.level === "coordinator"
        ? [t("context.mySections"), scope.name].filter(Boolean).join(" · ")
        : scope.name;
  const inlineScopeName = scope.level === "all" ? t("territory.allSystemInline") : scope.name;

  // Crumbs only above the actor's own level are not links: the API would refuse them.
  const breadcrumbs: PageHeaderBreadcrumb[] = [];
  if (drilled) {
    if (root === "all") breadcrumbs.push({ label: t("context.allSystem"), href: buildDashboardHref(buildResetScopeQuery(query)) });
    for (const node of scope.path) {
      const reachable = LEVEL_DEPTH[node.level] >= LEVEL_DEPTH[root];
      breadcrumbs.push({
        label: node.name,
        href: reachable ? buildDashboardHref(buildDrillDownQuery({ level: node.level, id: node.id }, query)) : undefined,
      });
    }
    breadcrumbs.push({ label: headerScopeName });
  }

  const clubRows: HomeClubRow[] = rankClubs(data.children, reporting !== null).map(({ club, state }) => ({
    id: club.id,
    name: club.name,
    href: firstAccessibleHref(user, [`/dashboard/clubs/${club.id}`]) ?? null,
    state,
    sent: club.monthly_reports.submitted_sections,
    expected: club.monthly_reports.expected_sections,
  }));

  const node = progressNodeForScope(scope);
  const band =
    node && canViewScreen(user, "annual-folders-rankings") ? (
      <Suspense fallback={null}>
        <HomeProgressBandLoader node={node} root={root} yearId={period.ecclesiastical_year.id} />
      </Suspense>
    ) : null;

  return (
    <HomeView
      header={{
        scopeName: headerScopeName,
        yearLabel: yearLabelOf(data),
        reportsLabel: reporting ? `${monthLabel} ${reporting.year}` : null,
        computedLabel: formatDateTime(data.meta.computed_at, locale, {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: SACDIA_DISPLAY_TIMEZONE,
        }),
        cached: data.meta.cached,
        breadcrumbs: breadcrumbs.length > 0 ? breadcrumbs : undefined,
        backHref: drilled ? buildDashboardHref(buildResetScopeQuery(query)) : undefined,
      }}
      mode={resolveHomeMode(scope, query)}
      data={data}
      queues={queues}
      scopeName={inlineScopeName}
      monthLabel={monthLabel}
      drillHref={(child) => buildDashboardHref(buildDrillDownQuery(child, query))}
      clubRows={clubRows}
      band={band}
    />
  );
}
