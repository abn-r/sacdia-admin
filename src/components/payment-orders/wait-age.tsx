"use client";

import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";

import { QueueAge } from "@/components/review-queues/queue-age";
import type { QueueTiming } from "@/lib/review-queues/timing";
import { cn } from "@/lib/utils";

/**
 * How long a proof has waited. Past the long-wait line it reads
 * "9 d · más de 7" in amber; anything else is the shared queue age.
 */
export function WaitAge({ timing }: { timing: QueueTiming }) {
  const t = useTranslations("ops.paymentOrders.queue");
  if (timing.kind !== "age" || !timing.late || timing.slaDays === null) {
    return <QueueAge timing={timing} />;
  }
  return (
    <span
      data-late="true"
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap font-medium text-warning tabular-nums",
      )}
    >
      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
      {t("waitLate", { count: timing.days, days: timing.slaDays })}
    </span>
  );
}
