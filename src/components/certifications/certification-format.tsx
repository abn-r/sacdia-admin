"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Award,
  CalendarX2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  History,
  RotateCcw,
  UserMinus,
  type LucideIcon,
} from "lucide-react";

import {
  dayOf,
  nextStep,
  type CertificationEnrollmentRow,
  type NextStep,
  type NextStepIcon,
} from "@/lib/certifications/enrollments";
import { formatCalendarDate, todayInDisplayZone } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

export const NEXT_STEP_ICON: Record<NextStepIcon, LucideIcon> = {
  certified: Award,
  withdrawn: UserMinus,
  expired: CalendarX2,
  waiting: Clock,
  returned: RotateCcw,
  closeout: ClipboardCheck,
  idle: History,
  forward: ChevronRight,
};

export const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

/**
 * Dates of the certification screens: today in the display zone, a short date
 * («22 nov», with the year only when it is not this year) and a long one
 * («22 nov 2026»). Instants are read as calendar days of the display zone.
 */
export function useCertDates() {
  const locale = useLocale();
  return useMemo(() => {
    const today = todayInDisplayZone();
    const year = today.slice(0, 4);
    const long = (value: string | null | undefined) => {
      const day = dayOf(value);
      return day ? formatCalendarDate(day, locale, "short") : "—";
    };
    const short = (value: string | null | undefined) => {
      const day = dayOf(value);
      if (!day) return "—";
      const full = formatCalendarDate(day, locale, "short");
      return day.startsWith(year) ? full.replace(new RegExp(`\\s${year}$`), "") : full;
    };
    return { today, long, short };
  }, [locale]);
}

/**
 * The ONE next step of a row in words (mockup `E.next`). `short` drops the time
 * (the table shows the wait in its own column).
 */
export function useNextStepText() {
  const t = useTranslations("evaluation.certYear.certifications.next");
  const dates = useCertDates();

  return useMemo(() => {
    const values = (step: NextStep, short: boolean): Record<string, string | number> => {
      const base: Record<string, string | number> = { short: short ? "yes" : "no" };
      if ("days" in step) base.ago = step.days === null ? "" : t("ago", { days: step.days });
      if ("days" in step && step.days === null) base.short = "yes";
      if ("date" in step) base.date = dates.long(step.date);
      if ("approved" in step) {
        base.approved = step.approved;
        base.total = step.total;
      }
      if ("requirement" in step) base.requirement = step.requirement;
      if ("count" in step) base.count = step.count;
      return base;
    };
    const stepOf = (row: CertificationEnrollmentRow) => nextStep(row, dates.today);
    return {
      stepOf,
      rich: (row: CertificationEnrollmentRow, short = false): ReactNode => {
        const step = stepOf(row);
        return t.rich(step.kind, { ...values(step, short), b: bold });
      },
      plain: (row: CertificationEnrollmentRow, short = false): string => {
        const step = stepOf(row);
        return t.markup(step.kind, { ...values(step, short), b: (chunks) => chunks });
      },
    };
  }, [t, dates]);
}

/** Icon + the next step, as the «Ahora» cell and the «Ahora» box of the sheet show it. */
export function NextStepLine({
  row,
  short = false,
  className,
  iconClassName,
}: {
  row: CertificationEnrollmentRow;
  short?: boolean;
  className?: string;
  iconClassName?: string;
}) {
  const next = useNextStepText();
  const Icon = NEXT_STEP_ICON[next.stepOf(row).icon];
  return (
    <span className={cn("flex items-start gap-2", className)}>
      <Icon aria-hidden className={cn("mt-0.5 size-3.5 shrink-0 text-muted-foreground", iconClassName)} />
      <span className="min-w-0">{next.rich(row, short)}</span>
    </span>
  );
}
