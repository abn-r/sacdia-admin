"use client";

import Link from "next/link";
import { AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Figures,
  SectionCell,
  SectionLogo,
  SectionLogos,
  StateChip,
  useBoardEnv,
  useRowActions,
  useScreenT,
} from "@/components/activities/activity-row-parts";
import { useBoardState } from "@/components/activities/activities-board-context";
import { activityStatus, countStartingIn, hasFilters, isJoint, occursOn, rowsInMonth, sectionsOf } from "@/lib/activities/board";
import { monthName, weekdayHeads } from "@/lib/activities/format";
import { parseDateKey } from "@/lib/activities/helpers";
import { monthGridDays, periodMonths, type Period } from "@/lib/activities/period";
import { activityPhase, formatDayLabel, formatRangeLabel } from "@/lib/activities/view";
import type { Activity } from "@/lib/api/activities";
import { cn } from "@/lib/utils";

/** The pressed-button group of the view switch and the month tabs. */
export const PRESSED_GROUP = "inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5";
export const PRESSED_ITEM = cn(
  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm text-muted-foreground outline-none transition-colors",
  "hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
  "aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-card",
);

function MonthControl({
  period,
  rows,
  month,
  onMonth,
}: {
  period: Period;
  rows: Activity[];
  month: string;
  onMonth: (month: string) => void;
}) {
  const t = useScreenT();
  const { locale } = useBoardEnv();
  const months = periodMonths(period);
  if (period.kind === "trimestre") {
    return (
      <div role="group" aria-label={t("monthsLabel")} className={PRESSED_GROUP}>
        {months.map((candidate) => (
          <button
            key={candidate}
            type="button"
            aria-pressed={candidate === month}
            onClick={() => onMonth(candidate)}
            className={PRESSED_ITEM}
          >
            {monthName(candidate, locale)}
            <span className="tabular-nums text-muted-foreground">{countStartingIn(rows, candidate)}</span>
          </button>
        ))}
      </div>
    );
  }
  if (period.kind === "anio") {
    const index = months.indexOf(month);
    const step = (delta: number) => months[index + delta];
    return (
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("prevMonthOfYear")}
          aria-disabled={index === 0 || undefined}
          onClick={() => step(-1) && onMonth(step(-1)!)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <span className="flex min-w-36 flex-col items-center leading-tight" aria-live="polite">
          <b className="text-sm font-semibold">{monthName(month, locale)}</b>
          <small className="text-xs text-muted-foreground tabular-nums">
            {t("monthOfYear", { count: countStartingIn(rows, month), index: index + 1 })}
          </small>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("nextMonthOfYear")}
          aria-disabled={index === months.length - 1 || undefined}
          onClick={() => step(1) && onMonth(step(1)!)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    );
  }
  return <small className="text-sm text-muted-foreground tabular-nums">{t("monthCount", { count: countStartingIn(rows, month) })}</small>;
}

function EventPeek({ activity }: { activity: Activity }) {
  const { today, locale } = useBoardEnv();
  const t = useScreenT();
  const start = activity.activity_date ?? today;
  const end = activity.activity_end_date && activity.activity_end_date > start ? activity.activity_end_date : null;
  const taken = activityStatus(activity, today) === "taken";
  return (
    <DropdownMenuLabel className="flex max-w-72 flex-col gap-1.5 font-normal">
      <b className="text-sm font-semibold">{activity.name}</b>
      <small className="text-xs text-muted-foreground tabular-nums">
        {end ? formatRangeLabel(start, end, locale) : formatDayLabel(start, locale)}
        {activity.activity_time ? ` · ${activity.activity_time}` : ""}
      </small>
      <SectionCell activity={activity} size={16} />
      <div className="flex items-start gap-2 text-sm">
        {taken ? (
          <>
            <span className="text-xs text-muted-foreground">{t("peekAttendees")}</span>
            <Figures activity={activity} />
          </>
        ) : (
          <StateChip activity={activity} />
        )}
      </div>
    </DropdownMenuLabel>
  );
}

function EventChip({ activity, day }: { activity: Activity; day: string }) {
  const env = useBoardEnv();
  const t = useScreenT();
  const actions = useRowActions(activity).filter((action) => !action.hidden);
  const status = activityStatus(activity, env.today);
  const missing = status === "missing";
  const continues = Boolean(activity.activity_date && day !== activity.activity_date);
  const joint = isJoint(activity);
  const ownSection = env.sections.get(sectionsOf(activity)[0] ?? 0);
  const label = t("eventAria", {
    name: activity.name,
    day: formatDayLabel(day, env.locale),
    when: continues ? t("continues") : (activity.activity_time ?? ""),
    section: joint ? t("jointAll") : (ownSection?.name ?? ""),
    state: status,
  });
  const regular = actions.filter((action) => !action.destructive);
  const destructive = actions.filter((action) => action.destructive);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "flex w-full min-w-0 flex-col gap-0.5 rounded-md px-1.5 py-1 text-left text-xs outline-none transition-colors",
            "focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
            missing
              ? "bg-warning-soft text-warning-soft-foreground hover:bg-warning-soft/80"
              : status === "today"
                ? "bg-card shadow-card hover:bg-muted/40"
                : "bg-muted hover:bg-muted/70",
            activityPhase(activity, env.today) === "past" && !missing && "text-muted-foreground",
          )}
        >
          <span className="flex items-center gap-1">
            {missing ? <AlertCircle className="size-3 shrink-0" aria-hidden /> : null}
            <time className="tabular-nums max-lg:hidden">{continues ? t("continues") : activity.activity_time}</time>
            <span className="ml-auto inline-flex max-lg:ml-0">
              {joint ? <SectionLogos ids={sectionsOf(activity)} size={12} /> : <SectionLogo section={ownSection} size={14} />}
            </span>
          </span>
          <span className="truncate font-medium">{activity.name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <EventPeek activity={activity} />
        <DropdownMenuSeparator />
        {regular.map((action) =>
          action.href ? (
            <DropdownMenuItem key={action.label} asChild>
              <Link href={action.href}>
                {action.icon ? <action.icon aria-hidden /> : null}
                {action.label}
              </Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={action.label} onSelect={action.onSelect}>
              {action.icon ? <action.icon aria-hidden /> : null}
              {action.label}
            </DropdownMenuItem>
          ),
        )}
        {destructive.length > 0 ? <DropdownMenuSeparator /> : null}
        {destructive.map((action) => (
          <DropdownMenuItem key={action.label} variant="destructive" onSelect={action.onSelect}>
            {action.icon ? <action.icon aria-hidden /> : null}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * «Calendario»: always one month. «Mes» is that month; a quarter gets month
 * tabs with counts; a year gets a stepper bounded to it. Below md the grid
 * becomes an agenda: one card per day with something, plus today.
 */
export function ActivitiesCalendar({
  period,
  rows,
  month,
  onMonth,
  footer,
}: {
  period: Period;
  /** The scoped, filtered rows of the whole period. */
  rows: Activity[];
  month: string;
  onMonth: (month: string) => void;
  footer: React.ReactNode;
}) {
  const env = useBoardEnv();
  const t = useScreenT();
  const { filters, clearFilters } = useBoardState();
  const monthRows = rowsInMonth(rows, month);
  const days = monthGridDays(month);
  const heads = weekdayHeads(env.locale);
  const name = monthName(month, env.locale);
  const headingId = `activities-calendar-${month}`;

  let note: React.ReactNode = null;
  if (monthRows.length === 0) {
    const NoteIcon = rows.length ? CalendarDays : filters.missingOnly ? CheckCircle2 : Search;
    note = (
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
        <NoteIcon className="size-4 shrink-0" aria-hidden />
        <span>
          {rows.length
            ? t("nothingThisMonth", { month: name.toLocaleLowerCase(), count: rows.length, kind: period.kind })
            : filters.missingOnly && !filters.query && filters.typeId === null
              ? `${t("emptyMissingTitle", { who: env.focus ? (env.sections.get(env.focus)?.name ?? "") : t("theClub"), kind: period.kind })}. ${t("emptyMissingText")}`
              : hasFilters(filters)
                ? `${t("emptyFilteredTitle")}. ${t("emptyFilteredText")}`
                : `${t("emptyPeriodTitle", { kind: period.kind })}. ${t("emptyPeriodText", { kind: period.kind })}`}
        </span>
        {!rows.length && hasFilters(filters) ? (
          <Button type="button" variant="link" size="xs" className="h-auto p-0" onClick={clearFilters}>
            {t("clearFilters")}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id={headingId} className="sr-only">
          {t("calendarHeading", { month: name.toLocaleLowerCase(), year: month.slice(0, 4) })}
        </h2>
        <MonthControl period={period} rows={rows} month={month} onMonth={onMonth} />
        <span className="ml-auto flex items-center gap-4 text-xs text-muted-foreground max-sm:hidden" aria-hidden>
          <span className="inline-flex items-center gap-1">
            <AlertCircle className="size-3.5 text-warning" />
            {t("legendMissing")}
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-2xs not-italic text-primary-foreground tabular-nums">
              9
            </i>
            {t("legendToday")}
          </span>
        </span>
      </div>
      {note}
      <div className="overflow-hidden rounded-xl bg-card shadow-card max-md:overflow-visible max-md:bg-transparent max-md:shadow-none">
        <div className="grid grid-cols-7 border-b text-xs font-medium text-muted-foreground max-md:hidden" aria-hidden>
          {heads.map((head) => (
            <span key={head} className="px-2 py-1.5 max-lg:text-center">
              {head}
            </span>
          ))}
        </div>
        <ol aria-label={`${name} ${month.slice(0, 4)}`} className="grid grid-cols-7 max-md:grid-cols-1 max-md:gap-2">
          {days.map((day, index) => {
            const out = !day.startsWith(month);
            const dayRows = out ? [] : monthRows.filter((activity) => occursOn(activity, day));
            const isToday = day === env.today;
            return (
              <li
                key={day}
                aria-hidden={out || undefined}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "flex min-h-28 min-w-0 flex-col gap-1 border-b p-1.5 max-lg:min-h-22 max-lg:p-1",
                  index % 7 !== 0 && "border-l",
                  out && "bg-muted/30",
                  isToday && "bg-primary/10",
                  // Agenda below md: only days with something, and today.
                  "max-md:grid max-md:min-h-0 max-md:grid-cols-[4.5rem_minmax(0,1fr)] max-md:gap-x-2.5 max-md:rounded-lg max-md:border-0 max-md:bg-card max-md:p-2.5 max-md:shadow-card",
                  (out || (dayRows.length === 0 && !isToday)) && "max-md:hidden",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "inline-flex size-6 items-center justify-center self-start rounded-full text-xs font-medium tabular-nums max-md:hidden",
                    isToday ? "bg-primary font-semibold text-primary-foreground" : out && "text-muted-foreground",
                  )}
                >
                  {parseDateKey(day).getDate()}
                </span>
                <span className={cn("sr-only max-md:not-sr-only max-md:text-xs max-md:font-semibold", isToday && "max-md:text-primary-soft-foreground")}>
                  {isToday ? t("dayToday", { day: formatDayLabel(day, env.locale) }) : formatDayLabel(day, env.locale)}
                  {!out && dayRows.length === 0 ? <span className="sr-only">, {t("dayEmpty").toLocaleLowerCase()}</span> : null}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  {dayRows.map((activity) => (
                    <EventChip key={activity.activity_id} activity={activity} day={day} />
                  ))}
                  {isToday && dayRows.length === 0 ? (
                    <span className="hidden text-xs text-muted-foreground max-md:inline">{t("dayEmpty")}</span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {t("calendarFoot", {
            count: monthRows.length,
            month: name.toLocaleLowerCase(),
            missing: filters.missingOnly ? "true" : "false",
          })}
        </span>
        {footer}
      </div>
    </section>
  );
}

const SKELETON_BARS = [0, 1, 0, 0, 2, 1, 0, 1, 0, 0, 0, 2, 1, 1, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 2, 0, 0, 1];

export function ActivitiesCalendarSkeleton({ locale }: { locale: string }) {
  const t = useScreenT();
  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-card" aria-busy="true" aria-label={t("loadingCalendar")}>
      <div className="grid grid-cols-7 border-b text-xs font-medium text-muted-foreground" aria-hidden>
        {weekdayHeads(locale).map((head) => (
          <span key={head} className="px-2 py-1.5">
            {head}
          </span>
        ))}
      </div>
      <ol className="grid grid-cols-7" aria-hidden>
        {SKELETON_BARS.map((count, index) => (
          <li key={index} className={cn("flex min-h-28 flex-col gap-1 border-b p-1.5 max-lg:min-h-22", index % 7 !== 0 && "border-l")}>
            <Skeleton className="size-5 rounded-full" />
            {Array.from({ length: count }, (_, bar) => (
              <Skeleton key={bar} className="h-8" style={{ width: `${[78, 60, 70][(index + bar) % 3]}%` }} />
            ))}
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">
        {t("loading")}
      </p>
    </div>
  );
}
