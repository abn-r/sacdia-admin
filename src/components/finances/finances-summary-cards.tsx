"use client";

import { Calendar } from "lucide-react";
import { useTranslations } from "next-intl";
import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import { Skeleton } from "@/components/ui/skeleton";
import type { FinanceSummary } from "@/lib/api/finances";
import { useFinanceDates } from "@/lib/finances/dates";
import { openingBalance } from "@/lib/finances/ledger";
import { useFinanceMoney } from "@/lib/finances/money";
import type { FinancePeriod } from "@/lib/finances/period";
import { cn } from "@/lib/utils";

// ─── Skeleton ─────────────────────────────────────────────────────────────────

export function FinancesSummaryCardsSkeleton() {
  return (
    <KpiStrip rowFrom="xl">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} role="listitem" className="space-y-2 px-4 py-3.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </KpiStrip>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

interface FinancesSummaryCardsProps {
  summary: FinanceSummary;
  period: FinancePeriod;
  /** Movements per type of the period (from the by-category breakdown); null while it loads. */
  counts: { income: number; expense: number } | null;
}

/**
 * Five figures: opening balance, income, expenses, net and cumulative balance
 * (the one that answers the screen). The opening balance is derived exactly as
 * cumulative balance − the period's net, never from loaded rows.
 */
export function FinancesSummaryCards({ summary, period, counts }: FinancesSummaryCardsProps) {
  const t = useTranslations("finances.figures");
  const money = useFinanceMoney();
  const dates = useFinanceDates();

  const opening = openingBalance(summary);
  const month = period.month;
  const now = new Date();
  const closed = summary.period_closed === true;

  const startLabel = month
    ? t("openingMonth", { date: dates.dayMonth(`${period.year}-${String(month).padStart(2, "0")}-01`), year: period.year })
    : t("openingYear", { year: period.year });

  const endLabel = month
    ? closed
      ? t("closingMonth", { month: dates.monthName(month) })
      : t("closingOpenMonth", { date: dates.dayMonth(todayIso(now)) })
    : period.year < now.getFullYear()
      ? t("closingYear", { year: period.year })
      : t("closingToday", { date: dates.dayMonth(todayIso(now)) });

  const count = (value: number | undefined) =>
    value === undefined ? undefined : t("movements", { count: value });

  return (
    <KpiStrip rowFrom="xl" aria-label={t("label")}>
      <KpiStripItem
        label={t("opening")}
        value={money.balance(opening)}
        valueClassName={opening < 0 ? "text-destructive" : undefined}
        subline={startLabel}
      />
      <KpiStripItem
        label={t("income")}
        value={money.plain(summary.total_income)}
        subline={count(counts?.income)}
      />
      <KpiStripItem
        label={t("expenses")}
        value={money.plain(summary.total_expense)}
        subline={count(counts?.expense)}
      />
      <KpiStripItem
        label={month ? t("netMonth") : t("netPeriod")}
        value={money.signed(summary.net)}
        valueClassName={summary.net < 0 ? "text-destructive" : undefined}
        subline={t("netHint")}
      />
      <KpiStripItem
        label={t("balance")}
        value={money.balance(summary.balance)}
        valueClassName={summary.balance < 0 ? "text-destructive" : undefined}
        subline={endLabel}
        emphasis
      />
    </KpiStrip>
  );
}

function todayIso(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * The ecclesiastical-year accumulation, kept but labelled by its own name and
 * range (the period itself is the calendar month or year). Only a month view
 * has it: that is what the backend calculates.
 */
export function ChurchYearLine({
  summary,
  className,
}: {
  summary: FinanceSummary;
  className?: string;
}) {
  const t = useTranslations("finances.figures");
  const money = useFinanceMoney();
  const dates = useFinanceDates();
  const year = summary.ecclesiastical_year;
  if (!year) return null;

  return (
    <p
      className={cn("flex items-start gap-2 text-sm tabular-nums", className)}
      data-testid="church-year-line"
    >
      <Calendar className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        <b className="font-semibold">{t("churchYear", { name: year.name })}</b>{" "}
        <span className="text-muted-foreground">
          {t("churchYearRange", { from: dates.day(year.start_date), to: dates.day(year.end_date) })}
        </span>{" "}
        {t("churchYearTotals", {
          income: money.plain(summary.year_income),
          expenses: money.plain(summary.year_expenses),
        })}
      </span>
    </p>
  );
}
