"use client";

import Link from "next/link";
import { CalendarDays, CheckCircle2, ChevronDown, FileSearch, Plus, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { Button } from "@/components/ui/button";
import { BlockTable } from "@/components/activities/activities-table";
import {
  SectionLogo,
  SectionLogos,
  useBoardEnv,
  useScreenT,
  type BoardSection,
} from "@/components/activities/activity-row-parts";
import { useBoardState } from "@/components/activities/activities-board-context";
import {
  boardStats,
  capRows,
  filterRows,
  hasFilters,
  isJoint,
  sectionsOf,
  upcomingOf,
  UPCOMING_ALL,
  UPCOMING_FOCUS,
  rowsOfSection,
} from "@/lib/activities/board";
import { percent, periodLabel, shortMonth, weekdayShort } from "@/lib/activities/format";
import { activityDetailPath, parseDateKey } from "@/lib/activities/helpers";
import type { Period } from "@/lib/activities/period";
import { activityPhase, formatDayLabel } from "@/lib/activities/view";
import type { Activity } from "@/lib/api/activities";
import { cn } from "@/lib/utils";

function GroupLabel({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h3 className="text-sm font-semibold tracking-tight">{children}</h3>
      {aside ? <small className="text-xs text-muted-foreground">{aside}</small> : null}
    </div>
  );
}

function placeLine(activity: Activity, t: ReturnType<typeof useScreenT>): string {
  if (activity.platform === 1) return t("online");
  if (activity.platform === 2) return t("placeAndOnline", { place: activity.activity_place });
  return activity.activity_place;
}

/** «Próximas»: the next activities of the section, today first. */
function UpcomingList({ section, rows }: { section: BoardSection; rows: Activity[] }) {
  const env = useBoardEnv();
  const t = useScreenT();
  if (rows.length === 0) {
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground">
        {t("upcomingNone")}{" "}
        {env.capabilities.create ? (
          <Link href={env.newHref(section.id)} className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("scheduleOne")}
          </Link>
        ) : null}
      </p>
    );
  }
  return (
    <ul className="divide-y max-xl:grid max-xl:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] max-xl:divide-y-0">
      {rows.map((activity) => {
        const day = activity.activity_date ?? env.today;
        const isToday = activityPhase(activity, env.today) === "today";
        return (
          <li key={activity.activity_id}>
            <Link
              href={activityDetailPath(activity.activity_id)}
              className="flex items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset motion-reduce:transition-none"
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-10 shrink-0 flex-col items-center justify-center rounded-lg leading-none",
                  isToday ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                <b className="text-sm font-semibold tabular-nums">{parseDateKey(day).getDate()}</b>
                <small className="text-2xs">{shortMonth(day, env.locale)}</small>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-sm font-medium">{activity.name}</b>
                <small className="truncate text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {isToday ? t("stateToday") : weekdayShort(day, env.locale)}
                    {activity.activity_time ? ` · ${activity.activity_time}` : ""}
                  </span>
                  {placeLine(activity, t) ? ` · ${placeLine(activity, t)}` : ""}
                </small>
              </span>
              {isJoint(activity) ? <SectionLogos ids={sectionsOf(activity)} size={14} /> : null}
              <span className="sr-only">{isToday ? t("stateToday") : formatDayLabel(day, env.locale)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ReportButton({ sectionId, onShowReport }: { sectionId: number; onShowReport: (sectionId: number) => void }) {
  const t = useScreenT();
  return (
    <Button type="button" variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={() => onShowReport(sectionId)}>
      <FileSearch aria-hidden />
      {t("report")}
    </Button>
  );
}

function SectionBlock({
  section,
  rows: periodRows,
  upcoming,
  period,
  focused,
  onFocus,
  onShowReport,
}: {
  section: BoardSection;
  rows: Activity[];
  upcoming: Activity[];
  period: Period;
  focused: boolean;
  onFocus: (sectionId: number) => void;
  onShowReport: (sectionId: number) => void;
}) {
  const env = useBoardEnv();
  const t = useScreenT();
  const { filters, clearFilters, collapsed, toggleCollapsed } = useBoardState();
  const all = rowsOfSection(periodRows, section.id);
  const stats = boardStats(all, section.id, env.today);
  const rows = filterRows(all, filters, env.today);
  const shown = focused || filters.missingOnly ? rows : capRows(rows, env.today);
  const isCollapsed = !focused && collapsed.has(section.id);
  const headingId = `activities-block-${section.id}`;
  const bodyId = `activities-block-body-${section.id}`;

  const members = env.sectionMembers.get(section.id);
  const line = [
    members === undefined ? null : t("blockMembers", { count: members }),
    t("blockActivities", { count: stats.total }),
    stats.missing ? (
      <span key="m" className="font-medium text-warning">
        {t("blockMissing", { count: stats.missing })}
      </span>
    ) : stats.done ? (
      t("blockAllTaken")
    ) : null,
    stats.average !== null ? t("blockAverage", { value: percent(stats.average) }) : null,
  ].filter(Boolean);

  const title = (
    <>
      <SectionLogo section={section} size={32} />
      <span className="truncate">{section.name}</span>
    </>
  );

  let table: React.ReactNode;
  if (shown.length === 0) {
    const empty = filters.missingOnly
      ? { icon: CheckCircle2, title: t("emptyMissingTitle", { who: section.name, kind: period.kind }), text: t("emptyMissingFiltered") }
      : hasFilters(filters)
        ? { icon: Search, title: t("emptyFilteredTitle"), text: t("emptyFilteredText") }
        : { icon: CalendarDays, title: t("emptyPeriodTitle", { kind: period.kind }), text: t("emptyPeriodText", { kind: period.kind }) };
    table = (
      <EmptyState
        icon={empty.icon}
        title={empty.title}
        description={empty.text}
        variant={hasFilters(filters) ? "no-results" : "default"}
      >
        {hasFilters(filters) && !filters.missingOnly ? (
          <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
            {t("clearFilters")}
          </Button>
        ) : !hasFilters(filters) && env.capabilities.create ? (
          <Button asChild variant="outline" size="sm">
            <Link href={env.newHref(section.id)}>
              <Plus aria-hidden />
              {t("newInSection", { section: section.name })}
            </Link>
          </Button>
        ) : null}
      </EmptyState>
    );
  } else {
    const more = shown.length < rows.length;
    table = (
      <DataTableShell>
        <BlockTable rows={shown} sectionId={section.id} caption={`${section.name}, ${t("periodActivities", { kind: period.kind })}`} />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-sm text-muted-foreground">
          <span>
            {more
              ? t("showing", { shown: shown.length, total: rows.length })
              : filters.missingOnly
                ? t("countMissing", { count: rows.length })
                : t("countActivities", { count: rows.length })}
            {more ? (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={() => onFocus(section.id)}
                  className="font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {t("seeAllCount", { total: rows.length })}
                </button>
              </>
            ) : null}
          </span>
          <ReportButton sectionId={section.id} onShowReport={onShowReport} />
        </div>
      </DataTableShell>
    );
  }

  return (
    <section aria-labelledby={headingId} data-section={section.id} className="space-y-3">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 [grid-template-areas:'name_new'_'meta_meta'] max-sm:grid-cols-1 max-sm:gap-y-2 max-sm:[grid-template-areas:'name'_'meta'_'new']">
        <h2 id={headingId} className="min-w-0 text-lg font-semibold tracking-tight [grid-area:name]">
          {focused ? (
            <span className="inline-flex items-center gap-2.5">{title}</span>
          ) : (
            <button
              type="button"
              onClick={() => toggleCollapsed(section.id)}
              aria-expanded={!isCollapsed}
              aria-controls={bodyId}
              className="inline-flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {title}
              <ChevronDown
                aria-hidden
                className={cn("size-4 text-muted-foreground transition-transform motion-reduce:transition-none", isCollapsed && "-rotate-90")}
              />
            </button>
          )}
        </h2>
        {env.capabilities.create ? (
          <Button asChild variant="outline" size="sm" className="justify-self-end [grid-area:new] max-sm:justify-self-start">
            <Link href={env.newHref(section.id)}>
              <Plus aria-hidden />
              {t("newInSection", { section: section.name })}
            </Link>
          </Button>
        ) : null}
        {/* Under the name, aligned with its text (past the 32 px logo and its gap). */}
        <p className="flex flex-wrap items-center gap-x-1.5 pl-[2.625rem] text-sm text-muted-foreground [grid-area:meta] max-sm:pl-0">
          {line.map((bit, index) => (
            <span key={index} className="inline-flex items-center gap-1.5">
              {index > 0 ? <span aria-hidden>·</span> : null}
              {bit}
            </span>
          ))}
        </p>
      </header>
      <div id={bodyId} hidden={isCollapsed} className="grid gap-x-6 gap-y-3 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <GroupLabel aside={periodLabel(period, env.locale, t)}>{t("periodActivities", { kind: period.kind })}</GroupLabel>
          {table}
        </div>
        <aside aria-label={t("upcomingOf", { section: section.name })} className="max-xl:order-first">
          <GroupLabel>{t("upcomingTitle")}</GroupLabel>
          <div className="overflow-hidden rounded-xl bg-card shadow-card">
            <UpcomingList section={section} rows={upcomingOf(upcoming, section.id, env.today, focused ? UPCOMING_FOCUS : UPCOMING_ALL)} />
          </div>
        </aside>
      </div>
    </section>
  );
}

export function ActivitiesSectionBlocks({
  sections,
  rows,
  upcoming,
  period,
  focused,
  onFocus,
  onShowReport,
}: {
  sections: BoardSection[];
  rows: Activity[];
  upcoming: Activity[];
  period: Period;
  focused: boolean;
  onFocus: (sectionId: number) => void;
  onShowReport: (sectionId: number) => void;
}) {
  return (
    <div className="space-y-10">
      {sections.map((section) => (
        <SectionBlock
          key={section.id}
          section={section}
          rows={rows}
          upcoming={upcoming}
          period={period}
          focused={focused}
          onFocus={onFocus}
          onShowReport={onShowReport}
        />
      ))}
    </div>
  );
}

