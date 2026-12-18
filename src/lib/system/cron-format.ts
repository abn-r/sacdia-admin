/** Compact duration for run tables: `350 ms`, `1.2 s`, `2 min 5 s`. `—` when unknown. */
export function formatCronDuration(
  ms: number | null | undefined,
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string = (v) => String(v),
): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${formatNumber(ms)} ms`;
  if (ms < 60_000) {
    return `${formatNumber(ms / 1000, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s`;
  }
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${formatNumber(minutes)} min ${formatNumber(seconds)} s`;
}

/** Failures out of runs in 7 days, as a whole percentage; null when there is no data. */
export function failureRatePercent(rate: number | null | undefined): number | null {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return null;
  return Math.round(rate * 100);
}

/** Name of the month before `now`, in the given locale (the month "Miembro del mes" evaluates). */
export function previousMonthName(now: Date, locale: string): string {
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 12));
  return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(prev);
}

/** Uptime in whole units: days + hours, hours + minutes, or minutes (at least 1). */
export type UptimeParts = { days: number; hours: number; minutes: number };

export function uptimeParts(seconds: number): UptimeParts {
  const total = Math.max(0, Math.floor(seconds / 60));
  return { days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), minutes: total % 60 };
}
