"use client";

import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";

import type { InsuranceYear } from "@/lib/api/insurance-coverage";
import { daysUntil, formatMxn, isoDay } from "@/lib/insurance/config";

export type YearLinePrice = {
  /** Cost per person, null when the club type has no price. */
  unit: number | null;
  /** `purchase_deadline`, null when it has none. */
  deadline: string | null;
};

const rich = {
  b: (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>,
  muted: (chunks: ReactNode) => <span className="text-muted-foreground">{chunks}</span>,
};

/** Day as the panel writes it in a sentence («28 feb 2027»). */
export function useInsuranceDay() {
  const format = useFormatter();
  return (value: string) =>
    format.dateTime(isoDay(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
}

/**
 * Year line of a territory or a club: year, price, deadline and how long the
 * insurance is valid. `by` names what the price depends on when it varies.
 */
export function InsuranceYearLine({
  year,
  prices,
  by,
}: {
  year: InsuranceYear;
  prices: readonly YearLinePrice[];
  by: "field" | "type";
}) {
  const t = useTranslations("insurance_coverage.year");
  const day = useInsuranceDay();
  const set = prices.filter(
    (price): price is { unit: number; deadline: string | null } => price.unit !== null,
  );
  const left = (value: string) => {
    const days = daysUntil(value);
    return days >= 0 ? t("left", { count: days }) : t("gone");
  };

  const parts: ReactNode[] = [t.rich("label", { year: year.label, ...rich })];
  if (set.length === 0) {
    parts.push(<span className="text-muted-foreground">{t("noPrice")}</span>);
  } else {
    const units = [...new Set(set.map((price) => price.unit))].sort((a, b) => a - b);
    parts.push(
      units.length === 1
        ? t.rich("price", { price: formatMxn(units[0]), ...rich })
        : t.rich(by === "field" ? "priceRangeField" : "priceRangeType", {
            min: formatMxn(units[0]),
            max: formatMxn(units[units.length - 1]),
            ...rich,
          }),
    );
    const deadlines = [
      ...new Set(
        set.map((price) => price.deadline).filter((d): d is string => d !== null),
      ),
    ].sort();
    const first = deadlines[0];
    if (first) {
      if (deadlines.length > 1) {
        parts.push(t.rich("firstDeadline", { date: day(first), left: left(first), ...rich }));
      } else if (daysUntil(first) >= 0) {
        parts.push(t.rich("until", { date: day(first), left: left(first), ...rich }));
      } else {
        parts.push(t.rich("passed", { date: day(first), ...rich }));
      }
    }
  }
  parts.push(t("validUntil", { date: day(year.end_date) }));

  return (
    <p className="flex items-start gap-2 text-sm text-foreground/90" data-slot="insurance-year-line">
      <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 tabular-nums">
        {parts.map((part, index) => (
          // Parts are positional and never reorder.
          <span key={index}>
            {index > 0 ? " · " : null}
            {part}
          </span>
        ))}
      </span>
    </p>
  );
}
