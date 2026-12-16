"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDayLong, formatDayMonth, formatDayShort } from "./format-date";

/** Civil-day wording for the list and the detail ("sáb 12 dic", "en 5 días"). */
export function useDayLabels(currentYear: number | null) {
  const locale = useLocale();
  const t = useTranslations("queues.investitures.list.day.rel");

  return {
    short: (date: string | null | undefined) => formatDayShort(date, locale, currentYear) ?? "",
    long: (date: string | null | undefined) => formatDayLong(date, locale, currentYear) ?? "",
    month: (date: string | null | undefined) => formatDayMonth(date, locale, currentYear) ?? "",
    /** `offset` = days from today (negative = already past). */
    rel: (offset: number): string => {
      if (offset === 0) return t("today");
      if (offset === 1) return t("tomorrow");
      if (offset === -1) return t("yesterday");
      return offset > 0 ? t("inDays", { days: offset }) : t("daysAgo", { days: Math.abs(offset) });
    },
  };
}
