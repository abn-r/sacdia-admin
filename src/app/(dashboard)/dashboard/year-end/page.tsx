import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarOff, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { YearEndView, type YearEndLinks } from "@/components/year-end/year-end-view";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import { getYearEndOverview, listYearEndClosures, type YearEndOverview } from "@/lib/api/year-end";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { BLOCKER_PATHS, CATALOG_YEARS_PATH, YEAR_END_PATH } from "@/lib/year-end/overview";

type Query = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("year_end");
  return { title: t("page.title") };
}

function yearParam(raw: string | string[] | undefined): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,9}$/.test(value)) return undefined;
  const id = Number(value);
  return id > 0 ? id : undefined;
}

export default async function YearEndPage({ searchParams }: { searchParams: Query }) {
  const user = await requireAdminUser();
  if (!canAccessDashboardPath(user, YEAR_END_PATH)) return <PageAccessForbidden />;

  const t = await getTranslations("year_end");
  const yearId = yearParam((await searchParams).year);

  let overview: YearEndOverview;
  try {
    overview = await getYearEndOverview(yearId);
  } catch (error) {
    const shell = (body: ReactNode) => (
      <div className="space-y-6">
        <PageHeader title={t("page.title")} />
        {body}
      </div>
    );
    if (error instanceof ApiError && error.status === 403) {
      return shell(<EmptyState icon={Lock} title={t("empty.noAccessTitle")} description={t("empty.noAccessText")} />);
    }
    if (error instanceof ApiError && error.status === 404 && yearId) {
      return shell(
        <EmptyState icon={CalendarOff} title={t("empty.yearNotFoundTitle")} description={t("empty.yearNotFoundText")}>
          <Button asChild variant="outline">
            <Link href={YEAR_END_PATH}>
              <ArrowLeft aria-hidden />
              {t("header.backToCurrent")}
            </Link>
          </Button>
        </EmptyState>,
      );
    }
    const state = errorStateFromError(error);
    return shell(
      <ErrorState kind={state.kind} {...(state.detail ? { detail: state.detail } : {})} title={t("empty.loadError")} retry />,
    );
  }

  const links: YearEndLinks = {
    reports: canAccessDashboardPath(user, BLOCKER_PATHS.reports),
    folders: canAccessDashboardPath(user, BLOCKER_PATHS.folders),
    investitures: canAccessDashboardPath(user, BLOCKER_PATHS.investitures),
    enrollments: canAccessDashboardPath(user, BLOCKER_PATHS.enrollments),
    catalog: canAccessDashboardPath(user, CATALOG_YEARS_PATH),
  };

  if (overview.state === "no_year" || !overview.year) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.title")} />
        <EmptyState icon={CalendarOff} title={t("empty.noYearTitle")} description={t("empty.noYearText")}>
          {links.catalog ? (
            <Button asChild variant="outline">
              <Link href={CATALOG_YEARS_PATH}>{t("noNext.action")}</Link>
            </Button>
          ) : null}
        </EmptyState>
      </div>
    );
  }

  const closures = await listYearEndClosures().catch(() => null);

  return (
    <YearEndView
      overview={{ ...overview, year: overview.year }}
      closures={closures}
      links={links}
      computedAt={new Date().toISOString()}
      pinnedYear={yearId !== undefined}
    />
  );
}
