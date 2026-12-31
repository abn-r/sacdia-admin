import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Lock } from "lucide-react";

import { SectionReportView, type SectionReportViewProps } from "@/components/reports/board/section-report-view";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getDeliverySummary,
  getMonthlySectionReport,
  getPeriodicSectionReport,
  type ReportKind,
} from "@/lib/api/reports-delivery";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { readAuthorizationTerritory } from "@/lib/auth/territory-scope";
import { REPORTS_BASE } from "@/lib/reports/board-url";
import { parsePeriodParam, quarterMonths, type PeriodRef } from "@/lib/reports/period";

import { loadBoardYears } from "../../../../_data/board";

type Params = Promise<{ sectionId: string; kind: string; period: string }>;

const KINDS = new Set<ReportKind>(["monthly", "quarterly", "annual"]);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reportsBoard");
  return { title: t("page.metaTitle") };
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 403 || error.status === 404);
}

export default async function SectionReportPage({ params }: { params: Params }) {
  const user = await requireAdminUser();
  const raw = await params;
  const kind = raw.kind as ReportKind;
  const sectionId = Number(raw.sectionId);
  if (!KINDS.has(kind) || !Number.isInteger(sectionId) || sectionId <= 0) notFound();
  const periodRef: PeriodRef | null = parsePeriodParam(kind, decodeURIComponent(raw.period));
  if (!periodRef) notFound();

  const canPeriodic = canViewScreen(user, "reports-quarterly");
  if (!canAccessDashboardPath(user, REPORTS_BASE.monthly) || (kind !== "monthly" && !canPeriodic)) {
    return <PageAccessForbidden />;
  }

  const t = await getTranslations("reportsBoard");
  const years = await loadBoardYears();
  const generate = canCapability(user, "reports-quarterly", "generate");
  const regenerate = canCapability(user, "reports-quarterly", "regenerate");

  // Coordinators (the only actors without quarterly and annual) only read.
  const actions = {
    deliverLate: canPeriodic && canCapability(user, "reports-list", "deliver_late"),
    generate,
    regenerate,
    regenerateNote: generate && !regenerate,
  };

  const year =
    periodRef.kind === "monthly"
      ? (years.find((y) => {
          const months = [1, 2, 3, 4].flatMap((q) => quarterMonths(y, q));
          return months.some((m) => m.year === periodRef.year && m.month === periodRef.month);
        }) ?? null)
      : (years.find((y) => y.id === periodRef.yearId) ?? null);

  const blocked = (
    <div className="space-y-6">
      <PageHeader title={t("page.metaTitle")} />
      <EmptyState icon={Lock} title={t("page.noAccessTitle")} description={t("page.noAccessText")}>
        <Button asChild variant="outline">
          <Link href={REPORTS_BASE[kind]}>
            <ArrowLeft aria-hidden />
            {t("page.back")}
          </Link>
        </Button>
      </EmptyState>
    </div>
  );

  let props: SectionReportViewProps;
  try {
    const territory = readAuthorizationTerritory(user).level;
    const base = { periodRef, years, year, canPeriodic, actions };
    if (periodRef.kind === "monthly") {
      const detail = await getMonthlySectionReport(sectionId, periodRef.year, periodRef.month);
      props = {
        ...base,
        kind: "monthly",
        detail,
        territories: territoriesOf(detail.row, territory, canPeriodic),
        closesAt: null,
        atYearClose: false,
      };
    } else {
      const periodKind = periodRef.kind;
      const detail = await getPeriodicSectionReport(sectionId, {
        kind: periodKind,
        ecclesiastical_year_id: periodRef.yearId,
        ...(periodRef.kind === "quarterly" ? { quarter: periodRef.quarter } : {}),
      });
      // The period's closing date comes with the delivery summary of the club.
      const clubId = detail.row.club?.club_id;
      const summary = clubId
        ? await getDeliverySummary({
            kind: periodKind,
            ecclesiastical_year_id: periodRef.yearId,
            ...(periodRef.kind === "quarterly" ? { quarter: periodRef.quarter } : {}),
            scope: `club:${clubId}`,
          }).catch(() => null)
        : null;
      props = {
        ...base,
        kind: periodKind,
        detail,
        territories: territoriesOf(detail.row, territory, canPeriodic),
        closesAt: summary?.period.at_year_close ? (year?.end_date ?? null) : (summary?.period.closes_at ?? null),
        atYearClose: summary?.period.at_year_close ?? false,
      };
    }
  } catch (error) {
    if (isAccessError(error)) return blocked;
    const state = errorStateFromError(error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.metaTitle")} />
        <ErrorState kind={state.kind} {...(state.detail ? { detail: state.detail } : {})} retry />
      </div>
    );
  }

  return <SectionReportView {...props} />;
}

/** Union and field crumbs the actor may open: none for coordinators, from their own level down for the rest. */
function territoriesOf(
  row: { union: { id: number; name: string } | null; local_field: { id: number; name: string } | null },
  level: string,
  territorial: boolean,
) {
  if (!territorial) return [];
  const out: { level: "union" | "local_field"; id: number; name: string }[] = [];
  if (row.union && level !== "local_field") out.push({ level: "union", ...row.union });
  if (row.local_field) out.push({ level: "local_field", ...row.local_field });
  return out;
}
