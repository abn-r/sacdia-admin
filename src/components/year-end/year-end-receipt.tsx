"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  Award,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Files,
  Landmark,
  Lock,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { YearEndClosure, YearEndNextYear, YearEndStep, YearEndStepKey, YearEndYear } from "@/lib/api/year-end";
import { closingMonth, closureHealth, dayAfter, stepCount } from "@/lib/year-end/overview";
import { cn } from "@/lib/utils";

import { useYearEndFormat } from "./use-year-end-format";

const STEP_ICON: Record<YearEndStepKey, LucideIcon> = {
  member_of_month: Award,
  monthly_reports: Files,
  periodic_reports: Lock,
  finance_period: Landmark,
  commit: ClipboardList,
  notices: Bell,
};

const FAILURES_SHOWN = 5;

function StatusChip({ step }: { step: Pick<YearEndStep, "status"> }) {
  const t = useTranslations("year_end.receipt.status");
  if (step.status === "done") {
    return (
      <Badge variant="soft-success">
        <CheckCircle2 aria-hidden />
        {t("done")}
      </Badge>
    );
  }
  if (step.status === "failed") {
    return (
      <Badge variant="soft-destructive">
        <AlertCircle aria-hidden />
        {t("failed")}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary">
      <Clock aria-hidden />
      {t("pending")}
    </Badge>
  );
}

function Failures({ step }: { step: YearEndStep }) {
  const t = useTranslations("year_end.receipt");
  const [open, setOpen] = useState(false);
  if (step.failures.length === 0) return null;
  const rest = step.failures.length - FAILURES_SHOWN;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-1">
      <CollapsibleTrigger className="inline-flex items-center gap-1 rounded-sm text-destructive text-xs outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {t("failuresToggle", { count: step.failures.length })}
        <ChevronDown className={cn("size-3.5 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-1 space-y-0.5 text-xs">
          {step.failures.slice(0, FAILURES_SHOWN).map((failure) => (
            <li key={`${failure.ref}-${failure.reason}`} className="text-muted-foreground">
              <span className="font-mono text-foreground">{failure.ref}</span> · {failure.reason}
            </li>
          ))}
          {rest > 0 ? <li className="text-muted-foreground">{t("moreFailures", { count: rest })}</li> : null}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * «Registro del cierre»: one line per step with its figures, state and
 * attempts; the failures under the step; at the end, the next year's activation.
 * A list with chips, never a timeline.
 */
export function YearEndReceipt({
  year,
  closure,
  nextYear,
}: {
  year: YearEndYear;
  closure: YearEndClosure;
  nextYear: YearEndNextYear | null;
}) {
  const t = useTranslations("year_end.receipt");
  const { day, moment, month } = useYearEndFormat();
  const closing = closingMonth(year);
  const monthName = closing ? month(closing.month) : "";
  const health = closureHealth(closure);

  function words(step: YearEndStep): { title: string; sub: string } {
    const n = (key: string) => stepCount(step, key);
    switch (step.key) {
      case "member_of_month":
        return {
          title: t("steps.member_of_month.title", { month: monthName }),
          sub: t("steps.member_of_month.sub", { evaluated: n("evaluated"), winners: n("with_winners") }),
        };
      case "monthly_reports":
        return {
          title: t("steps.monthly_reports.title", { delivered: n("delivered") }),
          sub: t("steps.monthly_reports.sub", { created: n("created"), undelivered: n("closed_undelivered") }),
        };
      case "periodic_reports":
        return {
          title: t("steps.periodic_reports.title", { year: year.label }),
          sub: t("steps.periodic_reports.sub", { annual: n("annual_frozen"), quarterly: n("quarterly_frozen") }),
        };
      case "finance_period":
        return {
          title: t("steps.finance_period.title", { month: monthName }),
          sub: t("steps.finance_period.sub", { closed: n("closed"), already: n("already_closed") }),
        };
      case "commit":
        return {
          title: t("steps.commit.title", { enrollments: n("enrollments") }),
          sub: t("steps.commit.sub", { folders: n("folders"), investitures: n("investitures") }),
        };
      default:
        return { title: t("steps.notices.title"), sub: t("steps.notices.sub", { sent: n("sent") }) };
    }
  }

  const activated = moment(closure.next_year_activated_at);

  return (
    <section aria-labelledby="year-end-receipt" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="year-end-receipt" className="font-semibold text-base text-foreground tracking-tight">
          {t("title")}
        </h2>
        <span className="text-muted-foreground text-sm">
          {health.failures === 0 && health.retries === 0
            ? t("clean")
            : t("issues", { failures: health.failures, retries: health.retries })}
        </span>
      </div>
      <ul className="divide-y rounded-xl bg-card shadow-card">
        {closure.steps.map((step) => {
          const Icon = STEP_ICON[step.key] ?? Files;
          const { title, sub } = words(step);
          const finished = moment(step.finished_at);
          return (
            <li key={step.key} className="flex gap-3 px-4 py-3">
              <Icon
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  step.status === "done" ? "text-success" : step.status === "failed" ? "text-destructive" : "text-muted-foreground",
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground text-sm">{title}</p>
                <p className="text-muted-foreground text-xs">
                  {sub}
                  {step.finished_at ? ` · ${t("finishedAt", finished)}` : null}
                </p>
                <Failures step={step} />
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <StatusChip step={step} />
                {step.attempts > 1 ? (
                  <span className="text-muted-foreground text-xs tabular-nums">{t("attempts", { count: step.attempts })}</span>
                ) : null}
              </div>
            </li>
          );
        })}
        <li className="flex gap-3 px-4 py-3">
          <CalendarDays
            className={cn("mt-0.5 size-4 shrink-0", closure.next_year_activated_at ? "text-success" : "text-warning-soft-foreground")}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            {closure.next_year_activated_at && nextYear ? (
              <>
                <p className="font-medium text-foreground text-sm">{t("nextActive.title", { year: nextYear.label })}</p>
                <p className="text-muted-foreground text-xs">{t("nextActive.sub", { date: activated.date })}</p>
              </>
            ) : (
              <>
                <p className="font-medium text-foreground text-sm">
                  {nextYear ? t("nextPending.title", { year: nextYear.label }) : t("nextWaiting.title")}
                </p>
                <p className="text-muted-foreground text-xs">
                  {nextYear
                    ? t("nextPending.sub")
                    : t("nextWaiting.sub", { date: day(dayAfter(year.end_date)) })}
                </p>
              </>
            )}
          </div>
          <div className="shrink-0">
            {closure.next_year_activated_at ? (
              <StatusChip step={{ status: "done" }} />
            ) : (
              <Badge variant="secondary">
                <Clock aria-hidden />
                {t("waiting")}
              </Badge>
            )}
          </div>
        </li>
      </ul>
    </section>
  );
}
