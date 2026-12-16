"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { WindowStatus } from "./agenda-model";
import { DetailCard } from "./detail-card";
import { windowMeter } from "./detail-model";
import type { useDayLabels } from "./use-day-labels";

type DayLabels = ReturnType<typeof useDayLabels>;

export const WARNING_TEXT = "font-medium text-warning";

/** The decision window with its true proportion: how long it ran and how long it has left. */
export function WindowCard({
  status,
  start,
  end,
  today,
  labels,
}: {
  status: WindowStatus;
  start: string;
  end: string;
  today: string;
  labels: DayLabels;
}) {
  const t = useTranslations("queues.investitures.detail.window");
  const meter = windowMeter(start, end, today);

  const big =
    status.kind === "closed"
      ? t("closedSince", { date: labels.month(end) })
      : status.kind === "not_started"
        ? t("opensOn", { date: labels.month(start) })
        : t("closesIn", { left: status.left ?? 0 });
  const note =
    status.kind === "closed"
      ? t("noteClosed")
      : status.kind === "not_started"
        ? t("noteNotStarted")
        : t("noteOpen", { elapsed: meter.elapsed, total: meter.total, end: labels.month(end) });

  return (
    <DetailCard id="investiture-window-heading" title={t("title")}>
      <div className="px-4 py-3.5">
        <p
          className={cn(
            "font-semibold text-xl leading-[26px] tracking-tight",
            status.kind === "closed" && "text-destructive",
            status.kind === "closing" && WARNING_TEXT,
          )}
        >
          {big}
        </p>
        <div
          role="img"
          aria-label={t("meter", { elapsed: meter.elapsed, total: meter.total })}
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full rounded-full bg-muted-foreground"
            style={{ width: `${Math.round(meter.ratio * 100)}%` }}
          />
        </div>
        <p className="mt-1.5 flex justify-between text-muted-foreground text-xs tabular-nums">
          <span>{labels.short(start)}</span>
          <span>{labels.short(end)}</span>
        </p>
        <p className="mt-3 text-[13px] text-muted-foreground leading-[18px]">{note}</p>
      </div>
    </DetailCard>
  );
}
