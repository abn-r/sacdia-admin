"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  MONTHLY_LEGEND,
  MonthlyBand,
  MonthlyChipFace,
  useMonthlyStateLabel,
  type MonthlyBandSection,
} from "@/components/clubs/detail/monthly-band";
import { ReportSectionRows } from "@/components/clubs/detail/report-section-rows";
import { StateChip } from "@/components/reports/board/chips";
import { ErrorState } from "@/components/shared/error-state";
import {
  triggerClubMonthlyReportPdfDownload,
  triggerClubReportPdfDownload,
  type AnnualReport,
  type QuarterlyReport,
} from "@/lib/api/reports";
import type { ClubDelivery } from "@/lib/api/reports-delivery";
import { buildMonthlyBand, type MonthlyBandChip } from "@/lib/clubs/monthly-band";
import {
  buildReportCalendar,
  type CalendarYear,
  type ReportCalendarCell,
  type ReportCalendarSection,
  type ReportCalendarYear,
} from "@/lib/clubs/report-calendar";
import {
  calendarMonthName,
  formatCalendarMonth,
  localeToBcp47,
  todayInDisplayZone,
  useFormatDate,
} from "@/lib/format-locale";
import { quarterLabel } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

interface ReportsTabProps {
  /** Ecclesiastical years of the catalog: quarters count from each one's start date. */
  years: CalendarYear[];
  annualReports: AnnualReport[];
  quarterlyReports: QuarterlyReport[];
  /** The list request failed: show an error instead of empty periods. */
  annualReportsError?: boolean;
  quarterlyReportsError?: boolean;
  /** The report screens: a period opens the section's report page. */
  canOpenReports?: boolean;
  /**
   * reports:download without the report screens (the district pastor): a
   * period downloads the PDF through the club route.
   */
  canDownloadReports?: boolean;
  clubId?: number;
  /** Club `created_at`: periods before it say so instead of "no report". */
  registeredAt?: string | null;
  /** Monthly delivery of the club's sections, as the Reportes board computes it; null when not loaded. */
  monthlyDelivery?: ClubDelivery | null;
  monthlyReportsError?: boolean;
  /** The club's sections in display order, for the monthly rows. */
  sections?: Array<{ sectionId: number } & MonthlyBandSection>;
  /** reports-list: a month opens the section's monthly report page. */
  canOpenMonthly?: boolean;
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

/**
 * The club's reports as a calendar: one row per ecclesiastical year with
 * T1–T4 (counted from the year's start) and the annual report, so open periods
 * and gaps show at a glance.
 */
export function ReportsTab({
  years: catalog,
  annualReports,
  quarterlyReports,
  annualReportsError = false,
  quarterlyReportsError = false,
  canOpenReports = false,
  canDownloadReports = false,
  clubId,
  registeredAt = null,
  monthlyDelivery = null,
  monthlyReportsError = false,
  sections = [],
  canOpenMonthly = false,
  today = todayInDisplayZone(),
}: ReportsTabProps) {
  const tMonthly = useTranslations("people.clubDetail.reports.monthly");
  const t = useTranslations("people.clubDetail.reports");
  const tOld = useTranslations("clubs.detail.reports");
  const locale = useLocale();
  const formatDate = useFormatDate();
  const stateLabel = useMonthlyStateLabel();
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const canDownload = !canOpenReports && canDownloadReports && clubId !== undefined;

  if (annualReportsError && quarterlyReportsError) {
    return <ErrorState retry title={t("loadError")} />;
  }

  const years = buildReportCalendar({
    years: catalog,
    annual: annualReports,
    quarterly: quarterlyReports,
    registeredAt,
    sections: sections.map((section) => section.sectionId),
    delivery: monthlyDelivery,
    today,
  });
  const bounds = (year: ReportCalendarYear) => ({ start_date: year.start, end_date: year.end });

  function nameOf(cell: ReportCalendarCell, year: ReportCalendarYear) {
    return cell.kind === "annual"
      ? t("annualName", { year: year.label })
      : quarterLabel(bounds(year), cell.quarter ?? 1, locale);
  }

  const openNames = years.flatMap((year) =>
    year.cells.filter((cell) => cell.state === "open").map((cell) => nameOf(cell, year)),
  );
  const hasSectionRows = years.some((year) => year.cells.some((cell) => cell.sections.length > 0));
  const list = new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" });

  const sectionInfo = new Map(sections.map((section) => [section.sectionId, section]));
  const bands = new Map(
    (monthlyDelivery
      ? buildMonthlyBand({
          data: monthlyDelivery,
          sectionOrder: sections.map((section) => section.sectionId),
          years: years.map((year) => ({ id: year.yearId, start_date: year.start, end_date: year.end })),
          today,
        })
      : []
    ).map((band) => [band.yearId, band.rows]),
  );
  const hasMonthlyRows = [...bands.values()].some((rows) => rows.length > 0);
  const lateMonthly = [...bands.values()].flatMap((rows) =>
    rows.flatMap((row) =>
      row.late.map((value) =>
        tMonthly("lateItem", {
          month: calendarMonthName(value.month, locale, "long"),
          year: value.year,
          section: sectionInfo.get(row.sectionId)?.name ?? tMonthly("unknownSection"),
        }),
      ),
    ),
  );

  async function downloadMonthly(chip: MonthlyBandChip) {
    if (clubId === undefined || chip.reportId === null) return;
    setDownloadingKey(chip.key);
    try {
      await triggerClubMonthlyReportPdfDownload(clubId, chip.reportId);
    } catch {
      toast.error(t("downloadError"));
    } finally {
      setDownloadingKey(null);
    }
  }

  async function download(cell: ReportCalendarCell, section: ReportCalendarSection) {
    if (clubId === undefined || section.id === null) return;
    const key = `${cell.key}:${section.sectionId}`;
    setDownloadingKey(key);
    try {
      await triggerClubReportPdfDownload(clubId, cell.kind, section.id);
    } catch {
      toast.error(t("downloadError"));
    } finally {
      setDownloadingKey(null);
    }
  }

  function periodOf(cell: ReportCalendarCell) {
    const withYear = cell.kind === "annual";
    return `${formatCalendarMonth(cell.start, locale, withYear)} – ${formatCalendarMonth(cell.end, locale, withYear)}`;
  }

  function metaOf(cell: ReportCalendarCell) {
    switch (cell.state) {
      case "closed":
        return cell.closedAt
          ? t("closedOn", { date: formatDate(cell.closedAt, { day: "numeric", month: "short", year: "numeric" }) })
          : t("closedNoDate");
      case "open":
        return t("updatesDaily");
      case "beforeClub":
        return t("beforeClub");
      case "notStarted":
        return t("notStarted");
      default:
        return t("noReport");
    }
  }

  function renderCell(cell: ReportCalendarCell, year: ReportCalendarYear) {
    return (
      <div
        key={cell.key}
        className={cn(
          "flex min-w-0 flex-col items-start bg-card px-3.5 pt-3 pb-3.5 text-left text-sm",
          cell.kind === "annual" && "col-span-2 bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))] xl:col-span-1",
        )}
      >
        <span className="font-semibold text-[15px] leading-5">
          {cell.kind === "annual" ? t("annualShort") : t("quarterShort", { quarter: cell.quarter ?? 0 })}
        </span>
        <span className="mb-3 text-muted-foreground text-xs leading-4">{periodOf(cell)}</span>
        <span className="flex h-[22px] items-center">
          {cell.state === "closed" ? (
            <StateChip chip={{ key: "closed", tone: "outline" }} />
          ) : cell.state === "open" ? (
            <StateChip chip={{ key: "running", tone: "info" }} />
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </span>
        <span className="mt-1.5 text-muted-foreground text-xs leading-4">{metaOf(cell)}</span>
        <ReportSectionRows
          cell={cell}
          periodName={nameOf(cell, year)}
          sections={sectionInfo}
          clubId={clubId}
          canOpen={canOpenReports}
          canDownload={canDownload}
          downloadingKey={downloadingKey}
          onDownload={(target, section) => void download(target, section)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {annualReportsError !== quarterlyReportsError ? (
        <ErrorState
          variant="inline"
          retry
          title={annualReportsError ? tOld("loadErrorAnnual") : tOld("loadErrorQuarterly")}
        />
      ) : null}

      {monthlyReportsError ? <ErrorState variant="inline" retry title={tMonthly("loadError")} /> : null}

      {openNames.length > 0 || lateMonthly.length > 0 || hasSectionRows ? (
        <p className="text-muted-foreground text-sm">
          {openNames.length > 0 ? (
            <>
              <span className="font-semibold text-foreground">
                {t("openLead", { names: list.format(openNames), count: openNames.length })}
              </span>{" "}
              {t("openLeadHint")}
            </>
          ) : null}
          {lateMonthly.length > 0 ? (
            <>
              {openNames.length > 0 ? " " : null}
              <span className="font-semibold text-destructive">
                {lateMonthly.length <= 3
                  ? tMonthly("lateLead", { count: lateMonthly.length, items: list.format(lateMonthly) })
                  : tMonthly("lateLeadMany", { count: lateMonthly.length })}
              </span>
            </>
          ) : null}
          {hasSectionRows ? (
            <>
              {openNames.length > 0 || lateMonthly.length > 0 ? " " : null}
              {t("perSectionNote")}
            </>
          ) : null}
        </p>
      ) : null}

      {hasMonthlyRows ? (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label={tMonthly("legendLabel")}>
          {MONTHLY_LEGEND.map((state) => (
            <li key={state} className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <MonthlyChipFace state={state} className="h-[22px] w-7" />
              {stateLabel(state)}
            </li>
          ))}
        </ul>
      ) : null}

      {canDownload ? <p className="text-muted-foreground text-xs">{t("pastorNote")}</p> : null}

      {years.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("noYears")}</p>
      ) : null}

      {years.map((year) => (
        <section key={year.yearId} aria-labelledby={`reports-year-${year.yearId}`}>
          <div className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
            <h2
              id={`reports-year-${year.yearId}`}
              className="font-semibold text-[13px] text-muted-foreground leading-[18px]"
            >
              {year.label}
            </h2>
            {year.current ? (
              <span className="text-muted-foreground text-xs">{t("currentYear")}</span>
            ) : year.registeredIn && registeredAt ? (
              <span className="text-muted-foreground text-xs">
                {t("registeredOn", { date: formatDate(registeredAt, { day: "numeric", month: "short", year: "numeric" }) })}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-px overflow-hidden rounded-xl bg-border shadow-card">
            <div className="grid grid-cols-2 gap-px xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.3fr)]">
              {year.cells.map((cell) => renderCell(cell, year))}
            </div>
            {(bands.get(year.yearId)?.length ?? 0) > 0 ? (
              <MonthlyBand
                label={year.label}
                rows={bands.get(year.yearId) ?? []}
                sections={sectionInfo}
                canOpen={canOpenMonthly}
                canDownload={!canOpenMonthly && canDownloadReports && clubId !== undefined}
                downloadingKey={downloadingKey}
                onDownload={(chip) => void downloadMonthly(chip)}
              />
            ) : null}
          </div>
        </section>
      ))}
    </div>
  );
}
