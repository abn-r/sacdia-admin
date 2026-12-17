"use client";

import { useLocale } from "next-intl";
import { formatCalendarDate, parseIsoDateParts, todayInDisplayZone } from "@/lib/format-locale";

/**
 * Dates of this screen, from the fixed month tables (SSR and browser agree).
 * `civil` is for a date the member typed; `moment` for a timestamp, read in the
 * panel's zone and without the year while it is the current one.
 */
export function useCertificateDates() {
  const locale = useLocale();
  const thisYear = parseIsoDateParts(todayInDisplayZone())?.year;
  return {
    civil: (value?: string | null) => formatCalendarDate(value, locale, "short"),
    moment: (value?: string | null) => {
      if (!value) return "—";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "—";
      const day = todayInDisplayZone(date);
      const full = formatCalendarDate(day, locale, "short");
      return parseIsoDateParts(day)?.year === thisYear ? full.replace(/\s\d{4}$/, "") : full;
    },
  };
}
