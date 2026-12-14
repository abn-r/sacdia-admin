"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronDown, History } from "lucide-react";

import { ErrorState } from "@/components/shared/error-state";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { YearEndClosureItem } from "@/lib/api/year-end";
import { cn } from "@/lib/utils";
import { YEAR_END_PATH } from "@/lib/year-end/overview";

import { useYearEndFormat } from "./use-year-end-format";

/** «Cierres anteriores»: one line per closed year; each opens its record. `null` = the list failed. */
export function YearEndHistory({ items, currentYearId }: { items: YearEndClosureItem[] | null; currentYearId: number }) {
  const t = useTranslations("year_end.history");
  const { moment } = useYearEndFormat();
  const [open, setOpen] = useState(false);
  const count = items?.length ?? 0;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl bg-card shadow-card">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <History className="size-4 text-muted-foreground" aria-hidden />
          {t("title")}
        </span>
        <span className="flex items-center gap-1 text-primary">
          {items ? t("count", { count }) : null}
          <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t px-4">
          {items === null ? (
            <ErrorState variant="inline" retry title={t("loadError")} />
          ) : items.length === 0 ? (
            <p className="py-3 text-muted-foreground text-sm">{t("empty")}</p>
          ) : (
            <ul className="divide-y">
              {items.map((item) => {
                const at = moment(item.closed_at);
                const when = item.closed_at
                  ? t(item.actor_kind === "system" ? "bySystem" : "byUser", { date: at.date })
                  : t("notFinished");
                const current = item.year_id === currentYearId;
                return (
                  <li key={item.year_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="text-foreground">
                        <b className="font-semibold">{item.label}</b> · {when}
                      </span>
                      <span className="block text-muted-foreground text-xs tabular-nums">
                        {t("totals", {
                          enrollments: item.totals.enrollments,
                          folders: item.totals.folders,
                          delivered: item.totals.reports_delivered,
                          undelivered: item.totals.undelivered,
                        })}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {item.status !== "completed" ? (
                        <Badge variant={item.status === "failed" ? "soft-destructive" : "soft-info"}>
                          {t(`status.${item.status}`)}
                        </Badge>
                      ) : null}
                      {current ? (
                        <span className="text-muted-foreground text-xs">{t("current")}</span>
                      ) : (
                        <Link
                          href={`${YEAR_END_PATH}?year=${item.year_id}`}
                          className="rounded-sm font-medium text-primary text-sm hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {t("open", { year: item.label })}
                        </Link>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
