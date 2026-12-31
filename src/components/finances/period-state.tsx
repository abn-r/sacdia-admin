"use client";

import { Calendar, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/ui/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useFinanceDates } from "@/lib/finances/dates";
import { calendarMonthState, type FinancePeriod } from "@/lib/finances/period";

interface PeriodStateProps {
  period: FinancePeriod;
  /** Whether the viewed month is closed; null while unknown (loading, error) or for a whole year. */
  closed: boolean | null;
  /** Closing instant (ISO) of the month, when closed. */
  closedAt?: string | null;
  /** `viewer.can_write_closed_period`: corrects and deletes in closed months. */
  canWriteClosed: boolean;
  /** Holds any write capability of the screen (create, update or delete). */
  canWrite: boolean;
  /** Can add evidence photos (screen `update`). */
  canAddEvidence: boolean;
  /** id of the sentence, so a disabled «Nuevo movimiento» can point at it. */
  lineId: string;
  loading?: boolean;
}

/**
 * The state of the period in a chip, and in one sentence what it means for
 * whoever is looking: the same words as the sheet and the form, so a read-only
 * month always says why.
 */
export function PeriodState({
  period,
  closed,
  closedAt,
  canWriteClosed,
  canWrite,
  canAddEvidence,
  lineId,
  loading = false,
}: PeriodStateProps) {
  const t = useTranslations("finances.state");
  const tl = useTranslations("finances.libro");
  const dates = useFinanceDates();

  if (loading) {
    return (
      <div className="flex flex-wrap items-center gap-2" aria-busy="true">
        <Skeleton className="h-6 w-32 rounded-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
    );
  }

  let chip: React.ReactNode = null;
  let line: string;

  if (!period.month) {
    chip = <StatusBadge intent="neutral" icon={Calendar} label={t("wholeYear", { year: period.year })} />;
    line = canWriteClosed
      ? t("yearLineAdmin")
      : canWrite
        ? t("yearLineReadOnly")
        : t("yearLineView");
  } else if (closed === true) {
    chip = (
      <StatusBadge
        intent="neutral"
        icon={Lock}
        label={closedAt ? t("closedOn", { date: dates.day(closedAt) }) : t("closed")}
      />
    );
    line = canWriteClosed
      ? t("closedLineAdmin")
      : canAddEvidence
        ? `${t("closedReadOnly")} ${t("closedEvidence")}`
        : t("closedReadOnly");
  } else if (closed === false) {
    // The backend closes a month on the 1st of the next one. If that day already
    // passed and it is still open, the automatic closing is pending: never promise a past date.
    const closesOn = new Date(Date.UTC(period.year, period.month, 1)).toISOString();
    const overdue = calendarMonthState({ year: period.year, month: period.month }) === "closed";
    chip = <StatusBadge intent="info" icon={Calendar} label={t("open")} />;
    line = overdue
      ? tl("closePending")
      : canWrite
        ? t("openLine", { date: dates.day(closesOn) })
        : t("openLineView", { date: dates.day(closesOn) });
  } else {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5" data-testid="period-state">
      {chip}
      <p id={lineId} className="min-w-0 text-sm text-muted-foreground">
        {line}
      </p>
    </div>
  );
}
