"use client";

import { useId, useMemo } from "react";
import { useTranslations } from "next-intl";
import { NativeSelect } from "@/components/ui/native-select";
import { useFinanceDates } from "@/lib/finances/dates";
import {
  buildPeriodOptions,
  calendarMonthState,
  periodToValue,
  valueToPeriod,
  type FinancePeriod,
  type PeriodMonthState,
} from "@/lib/finances/period";
import { cn } from "@/lib/utils";

interface PeriodSelectProps {
  value: FinancePeriod;
  onChange: (period: FinancePeriod) => void;
  /** Open or closed hint of a month; defaults to the calendar rule (`calendarMonthState`). */
  monthState?: (period: { year: number; month: number }) => PeriodMonthState;
  /** Offered periods; defaults to the current year and the two before. */
  options?: FinancePeriod[];
  /**
   * Real state of the SELECTED period (the backend's `period_closed`). It wins
   * over the calendar rule in the selected option's label; null while unknown.
   */
  selectedState?: PeriodMonthState | null;
  /** Visible label above the control; without it the control carries an aria-label only. */
  label?: string;
  className?: string;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * ONE selector for the accounting period: a whole year or one month of it,
 * with its state (open/closed) written next to each month. A native select
 * grouped by year, so it works with a keyboard, a screen reader and a phone
 * picker without extra code.
 */
export function PeriodSelect({
  value,
  onChange,
  monthState = calendarMonthState,
  selectedState = null,
  options,
  label,
  className,
}: PeriodSelectProps) {
  const t = useTranslations("finances.period");
  const dates = useFinanceDates();
  const id = useId();

  const periods = useMemo(() => options ?? buildPeriodOptions(), [options]);
  const years = useMemo(() => {
    const byYear = new Map<number, FinancePeriod[]>();
    for (const period of periods) {
      byYear.set(period.year, [...(byYear.get(period.year) ?? []), period]);
    }
    // The current selection must always be selectable.
    if (!byYear.has(value.year)) byYear.set(value.year, [value]);
    return [...byYear.entries()].sort((a, b) => b[0] - a[0]);
  }, [periods, value]);

  const optionLabel = (period: FinancePeriod): string => {
    if (!period.month) return t("wholeYear", { year: period.year });
    const month = capitalize(dates.monthYear(period.year, period.month));
    const isSelected = periodToValue(period) === periodToValue(value);
    const state =
      isSelected && selectedState
        ? selectedState
        : monthState({ year: period.year, month: period.month });
    return `${month} · ${t(state === "open" ? "open" : "closed")}`;
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label ? (
        <label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </label>
      ) : null}
      <NativeSelect
        id={id}
        aria-label={label ? undefined : t("label")}
        className="w-full min-w-48"
        value={periodToValue(value)}
        onChange={(event) => {
          const next = valueToPeriod(event.target.value);
          if (next) onChange(next);
        }}
      >
        {years.map(([year, rows]) => (
          <optgroup key={year} label={String(year)}>
            {rows.map((period) => (
              <option key={periodToValue(period)} value={periodToValue(period)}>
                {optionLabel(period)}
              </option>
            ))}
          </optgroup>
        ))}
      </NativeSelect>
    </div>
  );
}
