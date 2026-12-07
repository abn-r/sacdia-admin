import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { AnnualReportDetailClient } from "@/components/periodic-reports/annual-report-detail-client";
import { ApiError } from "@/lib/api/client";
import {
  ecclesiasticalYearLabel,
  getAdminAnnualReport,
  listAdminAnnualReports,
  type AdminAnnualReport,
} from "@/lib/api/reports";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { buildSectionOptions } from "@/lib/periodic-reports/report-sections";
import { parsePositiveInt } from "@/lib/report-search-params";

const SCREEN_ID = "reports-annual";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("periodicReports");
  return { title: t("annual.detail.metaTitle") };
}

export default async function AnnualReportDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ club?: string }>;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("periodicReports");
  const reportId = parsePositiveInt((await params).id);
  if (!reportId) notFound();

  let report: AdminAnnualReport;
  try {
    report = await getAdminAnnualReport(reportId);
  } catch (error) {
    // Out-of-scope and missing reports both answer 404. A 403 (PERIODIC_REPORTS_FORBIDDEN
    // for coordinators, or a missing permission) means no access to the module.
    if (error instanceof ApiError && error.status === 403) {
      return <PageAccessForbidden />;
    }
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  // The same club and ecclesiastical year in its other sections. A failure only hides the switcher.
  const siblings = await listAdminAnnualReports({
    clubId: report.club_id,
    ecclesiasticalYearId: report.ecclesiastical_year_id,
    limit: 50,
  }).catch(() => null);
  const sectionOptions = buildSectionOptions(
    siblings?.items.some((item) => item.annual_report_id === report.annual_report_id)
      ? siblings.items
      : [report, ...(siblings?.items ?? [])],
    (item) => item.annual_report_id,
  );

  const period =
    ecclesiasticalYearLabel(report.ecclesiastical_year) ?? report.computed_data?.year_label ?? "—";

  // Reached from the club's Informes tab: the trail goes back there.
  const fromClub = parsePositiveInt((await searchParams).club) === report.club_id;
  const clubReportsHref = `/dashboard/clubs/${report.club_id}?tab=reports`;

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={
          fromClub
            ? [
                { label: report.club?.name ?? t("common.unknownClub"), href: clubReportsHref },
                { label: t("document.clubReports"), href: clubReportsHref },
                { label: period },
              ]
            : [
                { label: t("common.breadcrumbReports"), href: "/dashboard/reports" },
                { label: t("annual.page.title"), href: "/dashboard/reports?tab=annual" },
                { label: period },
              ]
        }
      />

      {/* Remounts with fresh server data after router.refresh() (e.g. after Recalcular). */}
      <AnnualReportDetailClient
        key={`${report.status}-${report.modified_at ?? ""}`}
        report={report}
        sectionOptions={sectionOptions}
        fromClubId={fromClub ? report.club_id : null}
        canRegenerate={canCapability(user, SCREEN_ID, "regenerate")}
        canDownload={canCapability(user, SCREEN_ID, "download")}
      />
    </div>
  );
}
