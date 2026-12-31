"use client";

import { Clock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { QueueTiming } from "@/lib/review-queues/timing";
import { cn } from "@/lib/utils";

/**
 * How long an item has waited, the same way in every queue: "Hoy", "Ayer",
 * "Hace 4 d"; past the queue's deadline "22 d · atrasada" in amber with a
 * clock; an item that expires on its own shows "Vence en 2 d".
 */
export function QueueAge({ timing, className }: { timing: QueueTiming; className?: string }) {
  const t = useTranslations("queues.kit.age");
  const format = useFormatter();

  if (timing.kind === "unknown") {
    return <span className={cn("text-muted-foreground", className)}>—</span>;
  }

  const label =
    timing.kind === "expiry"
      ? t("expiresIn", { count: timing.days })
      : timing.late
        ? t("late", { count: timing.days })
        : timing.days === 0
          ? t("today")
          : timing.days === 1
            ? t("yesterday")
            : t("daysAgo", { count: timing.days });

  const hint =
    timing.kind === "expiry"
      ? t("expiresHint", { date: format.dateTime(new Date(timing.expiresAt), { day: "numeric", month: "short" }) })
      : timing.slaDays !== null
        ? timing.late
          ? t("lateHint", { days: timing.days, sla: timing.slaDays })
          : t("slaHint", { sla: timing.slaDays })
        : undefined;

  return (
    <span
      data-late={timing.late ? "true" : undefined}
      title={hint}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap tabular-nums",
        timing.late ? "font-medium text-warning" : "text-muted-foreground",
        className,
      )}
    >
      {timing.late ? <Clock className="size-3.5 shrink-0" aria-hidden="true" /> : null}
      {label}
      {hint ? <span className="sr-only">. {hint}</span> : null}
    </span>
  );
}
