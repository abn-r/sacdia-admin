"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Download, Lock, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  MONTHLY_LEGEND,
  MonthlyBand,
  MonthlyChipFace,
  type MonthlyBandSection,
} from "@/components/clubs/detail/monthly-band";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  triggerClubMonthlyReportPdfDownload,
  triggerClubReportPdfDownload,
  type AnnualReport,
  type ClubMonthlyReports,
  type QuarterlyReport,
} from "@/lib/api/reports";
import { buildMonthlyBand, type MonthlyBandChip } from "@/lib/clubs/monthly-band";
import {
  buildReportCalendar,
  type ReportCalendarCell,
  type ReportCalendarYear,
} from "@/lib/clubs/report-calendar";
import {
  calendarMonthName,
  formatCalendarMonth,
  localeToBcp47,
  todayInDisplayZone,
  useFormatDate,
} from "@/lib/format-locale";
import { cn } from "@/lib/utils";

interface ReportsTabProps {
  annualReports: AnnualReport[];
  quarterlyReports: QuarterlyReport[];
  /** The list request failed: show an error instead of empty periods. */
  annualReportsError?: boolean;
  quarterlyReportsError?: boolean;
  /** The report screens: a period opens the report detail. */
  canOpenReports?: boolean;
  /**
   * reports:download without the report screens (the district pastor): a
   * period downloads the PDF through the club route.
   */
  canDownloadReports?: boolean;
  clubId?: number;
  /** Club `created_at`: periods before it say so instead of "no report". */
  registeredAt?: string | null;
  /** Monthly reports of the club's sections; null when not loaded. */
  monthlyReports?: ClubMonthlyReports | null;
  monthlyReportsError?: boolean;
  /** The club's sections in display order, for the monthly rows. */
  sections?: Array<{ sectionId: number } & MonthlyBandSection>;
  /** reports-list: a month opens the monthly report detail. */
  canOpenMonthly?: boolean;
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

/**
 * The club's reports as a calendar: one row per year with T1–T4 and the
 * annual report, so open periods and gaps show at a glance.
 */
export function ReportsTab({
  annualReports,
  quarterlyReports,
  annualReportsError = false,
  quarterlyReportsError = false,
  canOpenReports = false,
  canDownloadReports = false,
  clubId,
  registeredAt = null,
  monthlyReports = null,
  monthlyReportsError = false,
  sections = [],
  canOpenMonthly = false,
  today = todayInDisplayZone(),
}: ReportsTabProps) {
  const tMonthly = useTranslations("people.clubDetail.reports.monthly");
  const t = useTranslations("people.clubDetail.reports");
  const tOld = useTranslations("clubs.detail.reports");
  const tStatus = useTranslations("periodicReports.common.status");
  const locale = useLocale();
  const formatDate = useFormatDate();
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const canDownload = !canOpenReports && canDownloadReports && clubId !== undefined;

  if (annualReportsError && quarterlyReportsError) {
    return <ErrorState retry title={t("loadError")} />;
  }

  const years = buildReportCalendar({
    annual: annualReports,
    quarterly: quarterlyReports,
    registeredAt,
    today,
  });
  const currentYear = Number(today.slice(0, 4));
  const registeredYear = registeredAt ? Number(registeredAt.slice(0, 4)) : null;

  function nameOf(cell: ReportCalendarCell, year: number) {
    return cell.kind === "annual"
      ? t("annualName", { year })
      : t("quarterShortName", { quarter: cell.quarter ?? 0, year });
  }

  const openNames = years.flatMap((year) =>
    year.cells.filter((cell) => cell.state === "open").map((cell) => nameOf(cell, year.year)),
  );
  const list = new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" });

  const sectionInfo = new Map(sections.map((section) => [section.sectionId, section]));
  const bands = new Map(
    (monthlyReports
      ? buildMonthlyBand({
          data: monthlyReports,
          sectionOrder: sections.map((section) => section.sectionId),
          years: years.map((year) => year.year),
          today,
        })
      : []
    ).map((band) => [band.year, band.rows]),
  );
  const hasMonthlyRows = [...bands.values()].some((rows) => rows.length > 0);
  const missingMonthly = [...bands.entries()].flatMap(([year, rows]) =>
    rows.flatMap((row) =>
      row.missingMonths.map((month) =>
        tMonthly("missingItem", {
          month: calendarMonthName(month, locale, "long"),
          year,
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

  async function download(cell: ReportCalendarCell) {
    if (clubId === undefined || cell.id === null) return;
    setDownloadingKey(cell.key);
    try {
      await triggerClubReportPdfDownload(clubId, cell.kind, cell.id);
    } catch {
      toast.error(t("downloadError"));
    } finally {
      setDownloadingKey(null);
    }
  }

  function periodOf(cell: ReportCalendarCell) {
    if (cell.kind === "quarterly") {
      return `${formatCalendarMonth(cell.start, locale, false)} – ${formatCalendarMonth(cell.end, locale, false)}`;
    }
    if (cell.start && cell.end) {
      return `${formatCalendarMonth(cell.start, locale)} – ${formatCalendarMonth(cell.end, locale)}`;
    }
    return t("ecclesiasticalYear");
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
    const name = nameOf(cell, year.year);
    const hasReport = cell.id !== null;
    const href = hasReport
      ? `/dashboard/reports/${cell.kind}/${cell.id}${clubId !== undefined ? `?club=${clubId}` : ""}`
      : null;
    const body: ReactNode = (
      <>
        <span className="flex w-full items-center justify-between gap-2">
          <span className="font-semibold text-[15px] leading-5">
            {cell.kind === "annual" ? t("annualShort") : t("quarterShort", { quarter: cell.quarter ?? 0 })}
          </span>
          {hasReport && canOpenReports ? (
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          ) : hasReport && canDownload ? (
            <Download className="size-4 text-muted-foreground" aria-hidden="true" />
          ) : null}
        </span>
        <span className="mb-3 text-muted-foreground text-xs leading-4">{periodOf(cell)}</span>
        <span className="flex h-[22px] items-center">
          {cell.state === "closed" ? (
            <StatusBadge intent="neutral" icon={Lock} label={tStatus("finalized")} />
          ) : cell.state === "open" ? (
            <StatusBadge intent="info" icon={RefreshCw} label={tStatus("draft")} />
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </span>
        <span className="mt-1.5 text-muted-foreground text-xs leading-4">{metaOf(cell)}</span>
      </>
    );
    const className = cn(
      "flex min-w-0 flex-col items-start bg-card px-3.5 pt-3 pb-3.5 text-left text-sm",
      cell.kind === "annual" && "col-span-2 bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))] xl:col-span-1",
    );
    const interactive = "transition-colors hover:bg-muted focus-visible:relative focus-visible:z-10";
    if (href && canOpenReports) {
      return (
        <Link key={cell.key} href={href} prefetch={false} className={cn(className, interactive)} aria-label={t("openReport", { name })}>
          {body}
        </Link>
      );
    }
    if (hasReport && canDownload) {
      return (
        <button
          key={cell.key}
          type="button"
          className={cn(className, interactive, "disabled:opacity-60")}
          disabled={downloadingKey === cell.key}
          aria-label={t("downloadReport", { name })}
          onClick={() => void download(cell)}
        >
          {body}
        </button>
      );
    }
    return (
      <div key={cell.key} className={className}>
        {body}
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

      {openNames.length > 0 || missingMonthly.length > 0 ? (
        <p className="text-muted-foreground text-sm">
          {openNames.length > 0 ? (
            <>
              <span className="font-semibold text-foreground">
                {t("openLead", { names: list.format(openNames), count: openNames.length })}
              </span>{" "}
              {t("openLeadHint")}
            </>
          ) : null}
          {missingMonthly.length > 0 ? (
            <>
              {openNames.length > 0 ? " " : null}
              <span className="font-semibold text-destructive">
                {missingMonthly.length <= 3
                  ? tMonthly("missingLead", { count: missingMonthly.length, items: list.format(missingMonthly) })
                  : tMonthly("missingLeadMany", { count: missingMonthly.length })}
              </span>
            </>
          ) : null}
        </p>
      ) : null}

      {hasMonthlyRows ? (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label={tMonthly("legendLabel")}>
          {MONTHLY_LEGEND.map((state) => (
            <li key={state} className="flex items-center gap-1.5 text-muted-foreground text-xs">
              <MonthlyChipFace state={state} className="h-[22px] w-7" />
              {tMonthly(`legend.${state}`)}
            </li>
          ))}
        </ul>
      ) : null}

      {canDownload ? <p className="text-muted-foreground text-xs">{t("pastorNote")}</p> : null}

      {years.map((year) => (
        <section key={year.year} aria-labelledby={`reports-year-${year.year}`}>
          <div className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
            <h2 id={`reports-year-${year.year}`} className="font-semibold text-[13px] text-muted-foreground leading-[18px]">
              {year.year}
            </h2>
            {year.year === currentYear ? (
              <span className="text-muted-foreground text-xs">{t("currentYear")}</span>
            ) : year.year === registeredYear && registeredAt ? (
              <span className="text-muted-foreground text-xs">
                {t("registeredOn", { date: formatDate(registeredAt, { day: "numeric", month: "short", year: "numeric" }) })}
              </span>
            ) : null}
          </div>
          <div className="flex flex-col gap-px overflow-hidden rounded-xl bg-border shadow-card">
            <div className="grid grid-cols-2 gap-px xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.3fr)]">
              {year.cells.map((cell) => renderCell(cell, year))}
            </div>
            {(bands.get(year.year)?.length ?? 0) > 0 ? (
              <MonthlyBand
                year={year.year}
                rows={bands.get(year.year) ?? []}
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
