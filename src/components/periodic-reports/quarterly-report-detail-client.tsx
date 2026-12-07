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
  regenerateQuarterlyReport,
  triggerQuarterlyReportPdfDownload,
  type AdminQuarterlyReport,
} from "@/lib/api/reports";
import { reportSectionIdentity, type ReportSectionOption } from "@/lib/periodic-reports/report-sections";
import { useFormatNumber } from "@/lib/format-locale";
import { quarterMonths } from "@/lib/periodic-reports/period-months";

interface QuarterlyReportDetailClientProps {
  report: AdminQuarterlyReport;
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

export function QuarterlyReportDetailClient({
  report: initialReport,
  canRegenerate,
  canDownload,
  sectionOptions = [],
  fromClubId = null,
  today,
}: QuarterlyReportDetailClientProps) {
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
  const months = quarterMonths(report.year, report.quarter);
  const title = t("document.quarterlyTitle", { quarter: report.quarter, year: report.year });

  // Regenerate answers the bare row (no club relations): keep what we have.
  function applyUpdate(updated: AdminQuarterlyReport) {
    setReport((previous) => ({
      ...previous,
      ...updated,
      club: previous.club,
      club_section: updated.club_section ?? previous.club_section,
    }));
  }

  async function handleRegenerate() {
    try {
      applyUpdate(await regenerateQuarterlyReport(report.quarterly_report_id));
      toast.success(t("common.toasts.regenerated"));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("common.errors.regenerate"));
    }
  }

  async function handleDownload() {
    setDownloading(true);
    try {
      await triggerQuarterlyReportPdfDownload(report.quarterly_report_id);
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
        kind="quarterly"
        options={sectionOptions}
        currentReportId={report.quarterly_report_id}
        clubId={fromClubId}
      />

      <PeriodicReportDocument
        kind="quarterly"
        status={report.status}
        closedAt={report.finalized_at}
        calculatedAt={report.auto_generated_at}
        months={months}
        covered={monthly?.months_covered}
        computed={computed}
        baptized={monthly?.baptized_this_quarter ?? computed?.missionary?.baptized_this_quarter}
        baptizedTarget={monthly?.soul_target ?? null}
        meetings={[
          { label: t("document.meetings.planning"), value: count(monthly?.planning_meetings) },
          { label: t("document.meetings.parents"), value: count(monthly?.parent_meetings) },
          { label: t("document.meetings.youthCouncil"), value: count(monthly?.youth_council_attendance) },
          { label: t("document.meetings.churchBoard"), value: count(monthly?.church_board_attendance) },
          { label: t("document.meetings.camporees"), value: count(monthly?.camporees_attended) },
          {
            label: t("document.meetings.certificates"),
            value:
              monthly?.certificates_delivered == null
                ? null
                : monthly.certificates_delivered
                  ? t("common.yes")
                  : t("common.no"),
          },
        ]}
        narrative={[
          { label: t("document.narrative.churchParticipation"), items: monthly?.club_participation_description },
          { label: t("document.narrative.communityService"), items: monthly?.community_service_description },
        ]}
        today={today}
      />
    </div>
  );
}
