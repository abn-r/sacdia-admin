"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { PeriodicReportActions } from "@/components/periodic-reports/report-actions";
import { ReportSectionSwitch } from "@/components/periodic-reports/report-section-switch";
import {
  PeriodicReportDocument,
  PeriodicReportHero,
  usePeriodRange,
} from "@/components/periodic-reports/report-document";
import {
  ecclesiasticalYearLabel,
  regenerateAnnualReport,
  triggerAnnualReportPdfDownload,
  type AdminAnnualReport,
} from "@/lib/api/reports";
import { useFormatNumber } from "@/lib/format-locale";
import { reportSectionIdentity, type ReportSectionOption } from "@/lib/periodic-reports/report-sections";
import { monthsBetween } from "@/lib/periodic-reports/period-months";

interface AnnualReportDetailClientProps {
  report: AdminAnnualReport;
  /** Global super-admin / admin with reports:update — Recalcular. */
  canRegenerate: boolean;
  /** reports:download */
  canDownload: boolean;
  /** Reports of the same club and period, one per section (this one included). */
  sectionOptions?: ReportSectionOption[];
  /** The club the report was opened from; keeps the trail on the switcher links. */
  fromClubId?: number | null;
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

export function AnnualReportDetailClient({
  report: initialReport,
  canRegenerate,
  canDownload,
  sectionOptions = [],
  fromClubId = null,
  today,
}: AnnualReportDetailClientProps) {
  const t = useTranslations("periodicReports");
  const router = useRouter();
  const formatNumber = useFormatNumber();
  const periodRange = usePeriodRange();
  const [report, setReport] = useState(initialReport);
  const [downloading, setDownloading] = useState(false);

  const isClosed = report.status === "finalized";
  const computed = report.computed_data ?? null;
  const monthly = computed?.monthly_data ?? null;
  const clubName = report.club?.name ?? t("common.unknownClub");
  const clubLine = [report.club?.name, report.club?.churches?.name].filter(Boolean).join(" · ");
  const yearLabel =
    ecclesiasticalYearLabel(report.ecclesiastical_year) ?? computed?.year_label ?? "—";
  const months = monthsBetween(report.ecclesiastical_year?.start_date, report.ecclesiastical_year?.end_date);
  const title = t("document.annualTitle", { period: yearLabel });

  // Regenerate answers the bare row (no relations): keep what we have.
  function applyUpdate(updated: AdminAnnualReport) {
    setReport((previous) => ({
      ...previous,
      ...updated,
      club: previous.club,
      club_section: updated.club_section ?? previous.club_section,
      ecclesiastical_year: previous.ecclesiastical_year,
    }));
  }

  async function handleRegenerate() {
    try {
      applyUpdate(await regenerateAnnualReport(report.annual_report_id));
      toast.success(t("common.toasts.regenerated"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.errors.regenerate"));
    }
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      await triggerAnnualReportPdfDownload(report.annual_report_id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.errors.download"));
    } finally {
      setDownloading(false);
    }
  }

  const count = (value: number | null | undefined) => (value == null ? null : formatNumber(value));

  return (
    <div className="space-y-5">
      <PeriodicReportHero
        title={title}
        status={report.status}
        period={periodRange(months)}
        club={clubLine || null}
        section={reportSectionIdentity(report)}
        actions={
          <PeriodicReportActions
            canRegenerate={canRegenerate}
            canDownload={canDownload}
            isClosed={isClosed}
            downloading={downloading}
            reportLabel={`${[clubName, reportSectionIdentity(report)?.name].filter(Boolean).join(" · ")} · ${title}`}
            onRegenerate={handleRegenerate}
            onDownload={handleDownload}
          />
        }
      />

      <ReportSectionSwitch
        kind="annual"
        options={sectionOptions}
        currentReportId={report.annual_report_id}
        clubId={fromClubId}
      />

      <PeriodicReportDocument
        kind="annual"
        status={report.status}
        closedAt={report.finalized_at}
        calculatedAt={report.auto_generated_at}
        months={months}
        covered={monthly?.months_covered}
        computed={computed}
        baptized={monthly?.baptized_this_year ?? computed?.missionary?.baptized_total}
        meetings={[
          { label: t("document.meetings.planning"), value: count(monthly?.planning_meetings) },
          { label: t("document.meetings.parents"), value: count(monthly?.parent_meetings) },
          { label: t("document.meetings.camporees"), value: count(monthly?.camporees_attended) },
          { label: t("document.meetings.totalBaptized"), value: count(monthly?.total_baptized) },
        ]}
        topAchievers={computed?.top_achievers ?? null}
        narrative={[
          { label: t("document.narrative.achievements"), items: monthly?.annual_achievements_description },
          { label: t("document.narrative.communityService"), items: monthly?.community_service_description },
        ]}
        today={today}
      />
    </div>
  );
}
