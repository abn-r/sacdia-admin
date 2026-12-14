"use client";

import Link from "next/link";
import { AlertTriangle, Check, Lock, MinusCircle, Pencil, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import type { MonthlyBandChip, MonthlyBandRow, MonthlyChipState } from "@/lib/clubs/monthly-band";
import { calendarMonthName, localeToBcp47 } from "@/lib/format-locale";
import { sectionReportHref } from "@/lib/reports/board-url";
import { formatPeriodParam } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export type MonthlyBandSection = { name: string; logoSrc: string | null };

const CHIP_TONE: Record<MonthlyChipState, string> = {
  delivered: "bg-success/10 text-success",
  empty: "bg-warning-soft text-warning-soft-foreground",
  late: "bg-destructive/10 text-destructive",
  capture: "border-info border-dashed text-info",
  closedUndelivered: "bg-muted text-muted-foreground",
  future: "border-muted-foreground/40 border-dashed",
  none: "",
};

const CHIP_ICON: Partial<Record<MonthlyChipState, LucideIcon>> = {
  delivered: Check,
  empty: MinusCircle,
  late: AlertTriangle,
  capture: Pencil,
  closedUndelivered: Lock,
};

export const MONTHLY_LEGEND: Exclude<MonthlyChipState, "none">[] = [
  "delivered",
  "empty",
  "capture",
  "late",
  "closedUndelivered",
  "future",
];

/** A month's state in the Reportes board's words; the club tab adds its own for the rest. */
export function useMonthlyStateLabel() {
  const t = useTranslations("people.clubDetail.reports.monthly.state");
  const tChips = useTranslations("reportsBoard.chips");
  return (state: MonthlyChipState) =>
    state === "future" || state === "none" || state === "closedUndelivered" ? t(state) : tChips(state);
}

/** The chip without its action: also used by the legend. */
export function MonthlyChipFace({ state, className }: { state: MonthlyChipState; className?: string }) {
  const Icon = CHIP_ICON[state];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-[26px] min-w-0 items-center justify-center rounded-md border border-transparent",
        CHIP_TONE[state],
        className,
      )}
    >
      {Icon ? <Icon className="size-3.5" /> : null}
    </span>
  );
}

interface MonthlyBandProps {
  /** "2026" or "2026–2027". */
  label: string;
  rows: MonthlyBandRow[];
  sections: Map<number, MonthlyBandSection>;
  /** reports-list: a month opens the section's monthly report page. */
  canOpen: boolean;
  /** The district pastor: a delivered month downloads its PDF. */
  canDownload: boolean;
  downloadingKey: string | null;
  onDownload: (chip: MonthlyBandChip) => void;
}

/**
 * Monthly reports of one ecclesiastical year, under the quarter cells they
 * feed: per quarter, one row per section with a chip per month, and a summary
 * per section in the annual column.
 */
export function MonthlyBand({ label, rows, sections, canOpen, canDownload, downloadingKey, onDownload }: MonthlyBandProps) {
  const t = useTranslations("people.clubDetail.reports.monthly");
  const locale = useLocale();
  const monthShort = (month: number) => {
    const name = calendarMonthName(month, locale, "short");
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const monthLong = (month: number) => calendarMonthName(month, locale, "long");
  const list = (items: string[]) =>
    new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" }).format(items);
  const quarters = [0, 1, 2, 3].map((index) => rows[0]?.months.slice(index * 3, index * 3 + 3) ?? []);

  function sectionOf(sectionId: number): MonthlyBandSection {
    return sections.get(sectionId) ?? { name: t("unknownSection"), logoSrc: null };
  }

  const stateLabel = useMonthlyStateLabel();

  function renderChip(chip: MonthlyBandChip, sectionId: number) {
    const name = t("chipLabel", {
      section: sectionOf(sectionId).name,
      month: monthLong(chip.month),
      year: chip.year,
      state: stateLabel(chip.state),
    });
    const face = <MonthlyChipFace state={chip.state} className="w-full" />;
    const interactive =
      "rounded-md transition-shadow hover:shadow-[inset_0_0_0_1px_currentColor] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
    if (chip.state === "none") {
      return <span key={chip.key} className="h-[26px]" aria-hidden="true" />;
    }
    if (canOpen && chip.state !== "future") {
      return (
        <Link
          key={chip.key}
          href={sectionReportHref(sectionId, "monthly", formatPeriodParam({ kind: "monthly", year: chip.year, month: chip.month }))}
          prefetch={false}
          className={cn("flex min-w-0", interactive)}
          aria-label={t("openChip", { label: name })}
          title={name}
        >
          {face}
        </Link>
      );
    }
    if (chip.reportId && chip.hasPdf && canDownload) {
      return (
        <button
          key={chip.key}
          type="button"
          className={cn("flex min-w-0 disabled:opacity-60", interactive)}
          disabled={downloadingKey === chip.key}
          aria-label={t("downloadChip", { label: name })}
          title={name}
          onClick={() => onDownload(chip)}
        >
          {face}
        </button>
      );
    }
    return (
      <span key={chip.key} role="img" aria-label={name} title={name} className="flex min-w-0">
        {face}
      </span>
    );
  }

  function detailOf(row: MonthlyBandRow): string | null {
    if (row.late.length > 0) {
      return t("lateDetail", { count: row.late.length, months: list(row.late.map((m) => monthLong(m.month))) });
    }
    if (row.empty > 0) return t("emptyDetail", { count: row.empty });
    if (row.capturing.length > 0) {
      const months = list(row.capturing.map((m) => monthLong(m.month)));
      return t("capturingDetail", { count: row.capturing.length, months: months.charAt(0).toUpperCase() + months.slice(1) });
    }
    if (row.closedUndelivered > 0) return t("closedUndeliveredDetail", { count: row.closedUndelivered });
    return null;
  }

  const rowGrid = "grid grid-cols-[18px_repeat(3,minmax(0,1fr))] items-center gap-1.5";

  return (
    <div
      className="grid grid-cols-2 gap-px xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.3fr)]"
      aria-label={t("bandLabel", { year: label })}
      role="group"
    >
      {quarters.map((months, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 pt-2.5 pb-3">
          <div className={cn(rowGrid, "min-h-4")} aria-hidden="true">
            <span />
            {months.map((chip) => (
              <span key={chip.key} className="text-center text-muted-foreground text-xs leading-4">
                {monthShort(chip.month)}
              </span>
            ))}
          </div>
          {rows.map((row) => (
            <div key={row.sectionId} className={cn(rowGrid, "min-h-9")}>
              <LogoMark src={sectionOf(row.sectionId).logoSrc} size={18} />
              {row.months.slice(index * 3, index * 3 + 3).map((chip) => renderChip(chip, row.sectionId))}
            </div>
          ))}
        </div>
      ))}
      <div className="col-span-2 flex min-w-0 flex-col gap-0.5 bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))] px-3.5 pt-2.5 pb-3 xl:col-span-1">
        <span className="min-h-4 font-medium text-muted-foreground text-xs leading-4">{t("summaryTitle")}</span>
        {rows.map((row) => {
          const section = sectionOf(row.sectionId);
          const detail = detailOf(row);
          return (
            <div key={row.sectionId} className="grid min-h-9 grid-cols-[18px_minmax(0,1fr)] items-center gap-2">
              <LogoMark src={section.logoSrc} size={18} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium text-[13px] leading-4">{section.name}</span>
                <span className="truncate text-muted-foreground text-xs leading-4">
                  {row.expected === 0
                    ? t("noneDelivered")
                    : t.rich("deliveredCount", {
                        delivered: row.delivered,
                        expected: row.expected,
                        b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b>,
                      })}
                  {detail ? ` · ${detail}` : null}
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
