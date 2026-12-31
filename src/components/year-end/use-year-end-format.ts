"use client";

import { useLocale } from "next-intl";

import { calendarMonthName, formatCalendarDate } from "@/lib/format-locale";
import { zonedMoment } from "@/lib/year-end/overview";

/** Dates of the year-end screen: calendar days as written («31 dic 2026») and instants in Mexico City time. */
export function useYearEndFormat() {
  const locale = useLocale();
  const day = (date: string | null | undefined) => formatCalendarDate(date ?? null, locale, "short");
  const moment = (iso: string | null | undefined) => {
    const zoned = zonedMoment(iso);
    return zoned ? { date: day(zoned.date), time: zoned.time } : { date: "—", time: "" };
  };
  const month = (value: number) => calendarMonthName(value, locale, "long");
  return { locale, day, moment, month };
}
