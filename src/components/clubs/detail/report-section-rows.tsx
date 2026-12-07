"use client";

import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import type { MonthlyBandSection } from "@/components/clubs/detail/monthly-band";
import type { ReportCalendarCell, ReportCalendarSection } from "@/lib/clubs/report-calendar";
import { calendarMonthName, localeToBcp47 } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

interface ReportSectionRowsProps {
  cell: ReportCalendarCell;
  /** "T2 2026" / "Anual 2025": names the open and download actions. */
  periodName: string;
  sections: Map<number, MonthlyBandSection>;
  clubId?: number;
  /** The report screens: a row opens its report. */
  canOpen: boolean;
  /** The district pastor: a row downloads its PDF. */
  canDownload: boolean;
  downloadingKey: string | null;
  onDownload: (cell: ReportCalendarCell, section: ReportCalendarSection) => void;
}

const ROW =
  "grid min-h-[30px] w-full grid-cols-[16px_minmax(0,1fr)_auto_auto] items-center gap-1.5 rounded-md px-1.5 py-[3px] text-left";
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
              {section.state === "none" ? "—" : section.state === "missing" ? t("noReport") : note}
            </span>
            <span className="inline-flex size-4 justify-center text-muted-foreground">
              {section.state === "report" && canOpen ? (
                <ChevronRight className="size-4" aria-hidden="true" />
              ) : section.state === "report" && canDownload ? (
                <Download className="size-4" aria-hidden="true" />
              ) : null}
            </span>
          </>
        );
        const label = `${name}, ${periodName}`;
        if (section.state === "report" && canOpen) {
          return (
            <li key={section.sectionId}>
              <Link
                href={`/dashboard/reports/${cell.kind}/${section.id}${clubId !== undefined ? `?club=${clubId}` : ""}`}
                prefetch={false}
                className={cn(ROW, INTERACTIVE)}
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
                className={cn(ROW, INTERACTIVE, "disabled:opacity-60")}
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
          <li key={section.sectionId} className={ROW}>
            {face}
          </li>
        );
      })}
    </ul>
  );
}
