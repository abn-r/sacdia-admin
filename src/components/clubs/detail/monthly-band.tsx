"use client";

import Link from "next/link";
import { AlertTriangle, Check, MinusCircle, Pencil, RefreshCw, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import type { MonthlyBandChip, MonthlyBandRow, MonthlyChipState } from "@/lib/clubs/monthly-band";
import { calendarMonthName, localeToBcp47 } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

export type MonthlyBandSection = { name: string; logoSrc: string | null };

const QUARTERS = [1, 2, 3, 4] as const;

const CHIP_TONE: Record<MonthlyChipState, string> = {
  delivered: "bg-success/10 text-success",
  deliveredBlank: "bg-warning-soft text-warning-soft-foreground",
  missing: "bg-destructive/10 text-destructive",
  capturing: "bg-muted text-muted-foreground",
  current: "border-info border-dashed text-info",
  future: "border-muted-foreground/40 border-dashed",
  none: "",
};

const CHIP_ICON: Partial<Record<MonthlyChipState, LucideIcon>> = {
  delivered: Check,
  deliveredBlank: MinusCircle,
  missing: AlertTriangle,
  capturing: Pencil,
  current: RefreshCw,
};

export const MONTHLY_LEGEND: Exclude<MonthlyChipState, "none">[] = [
  "delivered",
  "deliveredBlank",
  "capturing",
  "current",
  "missing",
  "future",
];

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
  year: number;
  rows: MonthlyBandRow[];
  sections: Map<number, MonthlyBandSection>;
  /** reports-list: a month opens the monthly report detail. */
  canOpen: boolean;
  /** The district pastor: a closed month downloads its PDF. */
  canDownload: boolean;
  downloadingKey: string | null;
  onDownload: (chip: MonthlyBandChip) => void;
}

/**
 * Monthly reports of one year, under the quarter cells they feed: per quarter,
 * one row per section with a chip per month, and a summary per section in the
 * annual column.
 */
export function MonthlyBand({
  year,
  rows,
  sections,
  canOpen,
  canDownload,
  downloadingKey,
  onDownload,
}: MonthlyBandProps) {
  const t = useTranslations("people.clubDetail.reports.monthly");
  const locale = useLocale();
  const monthShort = (month: number) => {
    const name = calendarMonthName(month, locale, "short");
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const monthLong = (month: number) => calendarMonthName(month, locale, "long");
  const list = (items: string[]) =>
    new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" }).format(items);

  function sectionOf(sectionId: number): MonthlyBandSection {
    return sections.get(sectionId) ?? { name: t("unknownSection"), logoSrc: null };
  }

  function renderChip(chip: MonthlyBandChip, sectionId: number) {
    const label = t("chipLabel", {
      section: sectionOf(sectionId).name,
      month: monthLong(chip.month),
      year,
      state: t(`state.${chip.state}`),
    });
    const face = <MonthlyChipFace state={chip.state} className="w-full" />;
    const interactive =
      "rounded-md transition-shadow hover:shadow-[inset_0_0_0_1px_currentColor] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
    if (chip.state === "none") {
      return <span key={chip.key} className="h-[26px]" aria-hidden="true" />;
    }
    if (chip.reportId && canOpen) {
      return (
        <Link
          key={chip.key}
          href={`/dashboard/reports/${chip.reportId}`}
          prefetch={false}
          className={cn("flex min-w-0", interactive)}
          aria-label={t("openChip", { label })}
          title={label}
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
          aria-label={t("downloadChip", { label })}
          title={label}
          onClick={() => onDownload(chip)}
        >
          {face}
        </button>
      );
    }
    return (
      <span key={chip.key} role="img" aria-label={label} title={label} className="flex min-w-0">
        {face}
      </span>
    );
  }

  function detailOf(row: MonthlyBandRow): string | null {
    if (row.missingMonths.length > 0) {
      return t("missingDetail", { count: row.missingMonths.length, months: list(row.missingMonths.map(monthLong)) });
    }
    if (row.blank > 0) return t("blankDetail", { count: row.blank });
    if (row.capturingMonths.length > 0) {
      const months = list(row.capturingMonths.map(monthLong));
      return t("capturingDetail", { count: row.capturingMonths.length, months: months.charAt(0).toUpperCase() + months.slice(1) });
    }
    return null;
  }

  const rowGrid = "grid grid-cols-[18px_repeat(3,minmax(0,1fr))] items-center gap-1.5";

  return (
    <div
      className="grid grid-cols-2 gap-px xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.3fr)]"
      aria-label={t("bandLabel", { year })}
      role="group"
    >
      {QUARTERS.map((quarter) => {
        const months = [quarter * 3 - 2, quarter * 3 - 1, quarter * 3];
        return (
          <div key={quarter} className="flex min-w-0 flex-col gap-0.5 bg-card px-3.5 pt-2.5 pb-3">
            <div className={cn(rowGrid, "min-h-4")} aria-hidden="true">
              <span />
              {months.map((month) => (
                <span key={month} className="text-center text-muted-foreground text-xs leading-4">
                  {monthShort(month)}
                </span>
              ))}
            </div>
            {rows.map((row) => (
              <div key={row.sectionId} className={cn(rowGrid, "min-h-9")}>
                <LogoMark src={sectionOf(row.sectionId).logoSrc} size={18} />
                {months.map((month) => renderChip(row.months[month - 1], row.sectionId))}
              </div>
            ))}
          </div>
        );
      })}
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
                    ? t("noneClosed")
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
