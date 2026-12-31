"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Clock, Inbox } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  FIGURES,
  LATE_DAYS,
  figureValue,
  type EnrollmentCounts,
  type FigureKey,
} from "@/lib/certifications/enrollments";
import { cn } from "@/lib/utils";

export const REVIEWS_HREF = "/dashboard/certifications/reviews";

/**
 * Summary field B of Certificaciones V2: five figures, each one a filter of the
 * list (pressing it again clears it). «Esperan revisión» leads and carries the
 * way to the queue.
 */
export function CertificationFigures({
  counts,
  late,
  active,
  onToggle,
  canReview,
  loading = false,
}: {
  counts: EnrollmentCounts | null;
  /** Reviews waiting `LATE_DAYS` or more. */
  late: number;
  active: FigureKey | null;
  onToggle: (figure: FigureKey) => void;
  canReview: boolean;
  loading?: boolean;
}) {
  const t = useTranslations("evaluation.certYear.certifications");

  const sub = (figure: FigureKey) => {
    if (!counts) return null;
    switch (figure) {
      case "revision":
        return late > 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-warning">
            <Clock aria-hidden className="size-3" />
            {t("figures.revisionLate", { count: late, days: LATE_DAYS })}
          </span>
        ) : (
          t("figures.revisionNoneLate")
        );
      case "participante":
        return t("figures.participanteSub");
      case "parado":
        return t("figures.paradoSub");
      case "ready":
        return t("figures.readySub");
      case "certified":
        return t("figures.certifiedSub", { count: counts.total });
    }
  };

  return (
    <div
      role="group"
      aria-label={t("figures.label")}
      data-slot="certification-figures"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-card sm:grid-cols-3 xl:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))]"
    >
      {FIGURES.map((figure, index) => {
        const lead = index === 0;
        const value = counts ? figureValue(counts, figure) : 0;
        const pressed = active === figure;
        return (
          <div
            key={figure}
            className={cn(
              "flex min-w-0 flex-col bg-card p-1",
              lead && "col-span-2 sm:col-span-1",
              figure === "certified" && "sm:col-span-2 xl:col-span-1",
            )}
          >
            <button
              type="button"
              aria-pressed={pressed}
              data-figure={figure}
              disabled={loading}
              onClick={() => onToggle(figure)}
              className={cn(
                "flex min-h-[76px] w-full flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors duration-150",
                "hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default motion-reduce:transition-none",
                pressed && "bg-primary-soft hover:bg-primary-soft",
              )}
            >
              <span className={cn("text-muted-foreground text-xs", pressed && "font-semibold text-foreground")}>
                {t(`figures.${figure}`)}
              </span>
              {loading ? (
                <Skeleton className="mt-1 h-[22px] w-3/5" />
              ) : (
                <>
                  <span
                    className={cn(
                      "font-semibold tabular-nums tracking-tight text-foreground",
                      lead ? "text-[28px] leading-[34px]" : "text-xl leading-[26px]",
                    )}
                  >
                    {value}
                  </span>
                  <span className="text-muted-foreground text-xs">{sub(figure)}</span>
                </>
              )}
            </button>
            {lead && canReview && !loading && value > 0 ? (
              <Link
                href={REVIEWS_HREF}
                className="mx-2.5 mb-1.5 inline-flex min-h-10 items-center gap-1.5 self-start text-primary text-sm underline-offset-4 hover:underline sm:min-h-6"
              >
                <Inbox aria-hidden className="size-3.5" />
                {t("links.toQueue")}
              </Link>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
