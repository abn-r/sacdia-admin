"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowLeft, CalendarDays, CheckCircle2, Clock, Info, type LucideIcon } from "lucide-react";

import { StatusBox } from "@/components/reports/board/report-content";
import { SummaryField } from "@/components/shared/summary-field";
import { Button } from "@/components/ui/button";
import type { YearEndClosureItem, YearEndOverview, YearEndYear } from "@/lib/api/year-end";
import { boardHref, REPORTS_BASE } from "@/lib/reports/board-url";
import {
  CATALOG_YEARS_PATH,
  closingMoments,
  closureHealth,
  dayAfter,
  YEAR_END_PATH,
  type BlockerTarget,
} from "@/lib/year-end/overview";

import { useYearEndFormat } from "./use-year-end-format";
import { YearEndBlockers } from "./year-end-blockers";
import { YearEndHistory } from "./year-end-history";
import { YearEndPlan } from "./year-end-plan";
import { YearEndReceipt } from "./year-end-receipt";

export type YearEndLinks = Record<BlockerTarget, boolean> & { catalog: boolean };

export type YearEndViewProps = {
  overview: YearEndOverview & { year: YearEndYear };
  /** `null` when the list of past closings failed to load. */
  closures: YearEndClosureItem[] | null;
  links: YearEndLinks;
  /** When the figures were read (server time). */
  computedAt: string;
  /** The URL asked for a specific year (a past closing). */
  pinnedYear: boolean;
};

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

function Line({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-foreground text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="max-w-3xl">{children}</span>
    </p>
  );
}

/**
 * Cierre de año. The year closes by itself when its last day ends: no button.
 * Before, what the system will do, when, and what is worth resolving first;
 * after, the system's record step by step. Read-only for every role.
 */
export function YearEndView({ overview, closures, links, computedAt, pinnedYear }: YearEndViewProps) {
  const t = useTranslations("year_end");
  const { day, moment } = useYearEndFormat();
  const { state, year, preview, closure, next_year: next, scope } = overview;
  const moments = closingMoments(overview.closes_at);
  const daysLeft = overview.days_left ?? 0;
  const left = daysLeft > 0 ? t("field.daysLeft", { count: daysLeft }) : t("field.lastDay");
  const firstDay = dayAfter(year.end_date);
  const computed = moment(computedAt);

  const header = (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("page.title")}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden />
            {t("header.context", { year: year.label, start: day(year.start_date), end: day(year.end_date) })}
          </span>
          {state === "open" ? <span>{t("header.today", { date: computed.date })}</span> : null}
        </p>
      </div>
      {pinnedYear ? (
        <Button asChild variant="outline" size="sm">
          <Link href={YEAR_END_PATH}>
            <ArrowLeft aria-hidden />
            {t("header.backToCurrent")}
          </Link>
        </Button>
      ) : null}
    </header>
  );

  const scopeMeta = t("field.scope", { clubs: scope.clubs, fields: scope.local_fields, unions: scope.unions });
  const catalogLink = links.catalog ? (
    <Button asChild variant="outline" size="sm">
      <Link href={CATALOG_YEARS_PATH}>{t("noNext.action")}</Link>
    </Button>
  ) : undefined;

  if (state === "closed" && closure) {
    const health = closureHealth(closure);
    const finished = moment(closure.finished_at ?? closure.started_at);
    const leftover = closure.late_left.count;
    return (
      <div className="space-y-6">
        {header}
        <SummaryField
          title={t("field.title")}
          meta={scopeMeta}
          lead={{
            value: t("field.closedLead", { year: year.label }),
            text: t(closure.actor_kind === "system" ? "field.closedTextSystem" : "field.closedText", finished),
          }}
          foot={<span>{t("field.noReopen")}</span>}
        >
          <div className="space-y-2">
            {closure.next_year_activated_at && next ? (
              <Line icon={CheckCircle2}>
                {t.rich("field.closedNext", { b, year: next.label, date: moment(closure.next_year_activated_at).date })}
              </Line>
            ) : next ? (
              <Line icon={Clock}>{t.rich("field.closedNextPending", { b, year: next.label })}</Line>
            ) : (
              <Line icon={AlertCircle}>{t("field.closedNoNext", { date: day(firstDay) })}</Line>
            )}
            <Line icon={Info}>
              {health.failures === 0 && health.retries === 0
                ? t("field.closedClean", { count: closure.steps.length })
                : t("field.closedIssues", { failures: health.failures, retries: health.retries })}
            </Line>
          </div>
        </SummaryField>
        <YearEndReceipt year={year} closure={closure} nextYear={next} />
        {leftover > 0 ? (
          <section aria-labelledby="year-end-leftover" className="space-y-2">
            <h2 id="year-end-leftover" className="font-semibold text-base text-foreground tracking-tight">
              {t("leftover.title")}
            </h2>
            <div className="flex flex-col gap-2 rounded-xl bg-card px-4 py-3 shadow-card sm:flex-row sm:items-center">
              <Clock className="size-4 shrink-0 text-destructive" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground text-sm">{t("leftover.item", { count: leftover })}</span>
                <span className="block text-muted-foreground text-xs">{t("leftover.text")}</span>
              </span>
              {links.reports ? (
                <Link
                  href={boardHref(REPORTS_BASE.monthly, { view: "attention" })}
                  className="shrink-0 rounded-sm font-medium text-primary text-sm hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {t("blockers.links.reports")}
                </Link>
              ) : null}
            </div>
          </section>
        ) : null}
        <YearEndHistory items={closures} currentYearId={year.year_id} />
      </div>
    );
  }

  if (state === "closing" || state === "closed") {
    const started = closure ? moment(closure.started_at) : null;
    return (
      <div className="space-y-6">
        {header}
        <SummaryField
          title={t("field.title")}
          meta={scopeMeta}
          lead={{
            value: t("field.closingLead", { year: year.label }),
            text: started
              ? t("field.closingTextRunning", started)
              : t("field.closingTextWaiting", { date: day(year.end_date) }),
          }}
          foot={<span>{t("field.noReopen")}</span>}
        >
          <Line icon={Info}>{closure ? t("field.closingLine") : t("field.closingLineWaiting")}</Line>
        </SummaryField>
        {closure ? <YearEndReceipt year={year} closure={closure} nextYear={next} /> : null}
        <YearEndHistory items={closures} currentYearId={year.year_id} />
      </div>
    );
  }

  const hasSections = preview !== null && preview.enrollments > 0;
  return (
    <div className="space-y-6">
      {header}
      {next ? null : (
        <StatusBox
          tone="warning"
          icon={AlertCircle}
          title={t("noNext.title", { date: day(firstDay) })}
          text={t("noNext.text")}
          actions={catalogLink}
        />
      )}
      <SummaryField
        title={t("field.title")}
        meta={scopeMeta}
        lead={{
          value: year.active ? t("field.openLead", { year: year.label }) : year.label,
          text: moments
            ? t("field.openText", { date: day(moments.lastMinute.date), time: moments.lastMinute.time, left })
            : left,
        }}
        foot={<span>{t("field.computedAt", computed)}</span>}
      >
        <div className="space-y-2">
          <Line icon={Info}>{t("field.openLine")}</Line>
          {moments ? (
            <Line icon={Clock}>{t("field.openStart", { date: day(moments.start.date), time: moments.start.time })}</Line>
          ) : null}
          {next ? (
            <Line icon={CalendarDays}>{t.rich("field.nextLine", { b, year: next.label, date: day(next.start_date) })}</Line>
          ) : null}
        </div>
      </SummaryField>
      {hasSections && preview ? (
        <YearEndPlan overview={overview} preview={preview} />
      ) : (
        <p className="rounded-xl bg-card px-4 py-3 text-muted-foreground text-sm shadow-card">{t("plan.noSections")}</p>
      )}
      <YearEndBlockers year={year} blockers={overview.blockers} daysLeft={daysLeft} links={links} />
      <YearEndHistory items={closures} currentYearId={year.year_id} />
    </div>
  );
}
