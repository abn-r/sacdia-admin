import Link from "next/link";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";

import { HomeWarningChip } from "@/components/dashboard/home-warning-chip";
import type { HomeQueueRow } from "@/lib/dashboard/home-queues";
import { cn } from "@/lib/utils";

/**
 * Age of a queue: the «Atrasado, N días» chip only when the queue has a
 * deadline and passed it; otherwise a muted «más antiguo, N días». Nothing for
 * an empty queue or one without a date (R12).
 */
export function HomeQueueAge({ row }: { row: HomeQueueRow }) {
  const t = useTranslations("dashboardHub.home.queues");
  if (row.count === 0 || row.timing.kind !== "age") return null;
  if (row.timing.late) {
    return <HomeWarningChip icon={Clock} label={t("late", { days: row.timing.days })} />;
  }
  return <span className="shrink-0 text-xs text-muted-foreground">{t("oldest", { days: row.timing.days })}</span>;
}

/**
 * One queue in a field: the whole row links to the queue. Name never
 * truncates. The name/age pair is a wrapping flex row, so it reacts to the
 * width the row really has (not the viewport): when both do not fit on one
 * line the age drops under the name, left-aligned. The count stays at the
 * right, spanning both lines. Empty queues are muted.
 */
export function HomeQueueLines({ rows }: { rows: readonly HomeQueueRow[] }) {
  const t = useTranslations("dashboardHub.home.queues.names");
  const formatNumber = useFormatNumber();
  return (
    <ul className="divide-y divide-primary-track">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={row.href}
            className="group flex min-h-11 items-center gap-3 rounded-sm py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span
                className={cn(
                  "min-w-0 font-medium break-words group-hover:underline",
                  row.count === 0 ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {t(row.nameKey)}
              </span>
              <HomeQueueAge row={row} />
            </span>
            <span
              className={cn(
                "w-8 shrink-0 text-right tabular-nums",
                row.count === 0 ? "text-muted-foreground" : "font-semibold text-foreground",
              )}
            >
              {formatNumber(row.count)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
