"use client";

import Link from "next/link";
import { AlertTriangle, ChevronRight, Download } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import type { MonthlyBandSection } from "@/components/clubs/detail/monthly-band";
import type { ReportCalendarCell, ReportCalendarSection } from "@/lib/clubs/report-calendar";
import { calendarMonthName, localeToBcp47 } from "@/lib/format-locale";
import { sectionReportHref } from "@/lib/reports/board-url";
import { cn } from "@/lib/utils";

interface ReportSectionRowsProps {
  cell: ReportCalendarCell;
  /** "T2 2026 · abr – jun" / "Anual 2025": names the open and download actions. */
  periodName: string;
  sections: Map<number, MonthlyBandSection>;
  clubId?: number;
  /** The report screens: a row opens the section's report page (also when the report is missing). */
  canOpen: boolean;
  /** The district pastor: a row downloads its PDF. */
  canDownload: boolean;
  downloadingKey: string | null;
  onDownload: (cell: ReportCalendarCell, section: ReportCalendarSection) => void;
}

const ROW = "grid min-h-[30px] w-full items-center gap-1.5 rounded-md px-1.5 py-[3px] text-left";
// A row with an action keeps a column for its chevron or download icon; a row
// without one gives that width to the name, so "Sin informe" does not cut it.
const WITH_ICON = "grid-cols-[16px_minmax(0,1fr)_auto_16px]";
const WITHOUT_ICON = "grid-cols-[16px_minmax(0,1fr)_auto]";
const INTERACTIVE = "transition-colors hover:bg-muted focus-visible:relative focus-visible:z-10";

/**
 * One row per section under a period: each section has its own quarterly and
 * annual report. A section without a report says so and is not clickable; a
 * section that did not exist yet reads as a dash.
 */
export function ReportSectionRows({
  cell,
  periodName,
  sections,
  clubId,
  canOpen,
  canDownload,
  downloadingKey,
  onDownload,
}: ReportSectionRowsProps) {
  const t = useTranslations("people.clubDetail.reports");
  const locale = useLocale();
  const list = new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" });
  if (cell.sections.length === 0) return null;

  function noteOf(section: ReportCalendarSection) {
    const note = section.note;
    if (!note) return null;
    if (note.kind === "missing") {
      return t("sectionNote.missing", {
        count: note.months.length,
        months: list.format(note.months.map((month) => calendarMonthName(month, locale, "long"))),
      });
    }
    const month = calendarMonthName(note.months[0] ?? 1, locale, "short");
    return note.kind === "only" ? t("sectionNote.only", { month }) : t("sectionNote.since", { month });
  }

  return (
    <ul aria-label={t("sectionRowsLabel", { name: periodName })} className="mt-2.5 -mx-1.5 flex w-[calc(100%+0.75rem)] flex-col gap-0.5 border-t pt-1.5">
      {cell.sections.map((section) => {
        const info = sections.get(section.sectionId);
        const name = info?.name ?? section.fallbackName ?? t("unknownSection");
        const note = noteOf(section);
        const face = (
          <>
            <LogoMark src={info?.logoSrc ?? null} size={16} />
            {info?.logoSrc ? null : <span aria-hidden="true" />}
            <span className={cn("truncate text-[13px] leading-4", section.state === "none" && "text-muted-foreground")}>
              {name}
            </span>
            <span
              className={cn(
                "whitespace-nowrap text-xs leading-4",
                section.note?.kind === "missing" ? "text-warning-soft-foreground" : "text-muted-foreground",
              )}
            >
              {section.state === "none" ? (
                "—"
              ) : section.state === "missing" ? (
                // The legend's "Sin informe" mark: the words do not fit beside
                // a section name in a quarter column, so they go to readers.
                <span className="inline-flex" title={t("noReport")}>
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">{t("noReport")}</span>
                </span>
              ) : (
                note
              )}
            </span>
            {(canOpen && section.state !== "none") ||
            (section.state === "report" && canDownload && clubId !== undefined) ? (
              <span className="inline-flex size-4 justify-center text-muted-foreground">
                {canOpen ? (
                  <ChevronRight className="size-4" aria-hidden="true" />
                ) : (
                  <Download className="size-4" aria-hidden="true" />
                )}
              </span>
            ) : null}
          </>
        );
        const label = `${name}, ${periodName}`;
        if (section.state !== "none" && canOpen) {
          return (
            <li key={section.sectionId}>
              <Link
                href={sectionReportHref(section.sectionId, cell.kind, cell.period)}
                prefetch={false}
                className={cn(ROW, WITH_ICON, INTERACTIVE)}
                aria-label={t("openSectionReport", { name: label })}
              >
                {face}
              </Link>
            </li>
          );
        }
        if (section.state === "report" && canDownload && clubId !== undefined) {
          const key = `${cell.key}:${section.sectionId}`;
          return (
            <li key={section.sectionId}>
              <button
                type="button"
                className={cn(ROW, WITH_ICON, INTERACTIVE, "disabled:opacity-60")}
                disabled={downloadingKey === key}
                aria-label={t("downloadSectionReport", { name: label })}
                onClick={() => onDownload(cell, section)}
              >
                {face}
              </button>
            </li>
          );
        }
        return (
          <li key={section.sectionId} className={cn(ROW, WITHOUT_ICON)}>
            {face}
          </li>
        );
      })}
    </ul>
  );
}
