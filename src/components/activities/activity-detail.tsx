"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Calendar, Clock, ExternalLink, Eye, FileSearch, ListChecks, MoreHorizontal, Pencil, Repeat } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { activityAudienceText } from "@/components/activities/activity-audience-label";
import { PEOPLE_GRID, RollEditor, rosterKey, useSecondary } from "@/components/activities/activity-roll";
import {
  ActivityStateBadge,
  BoardEnvProvider,
  SectionLogo,
  SectionLogos,
  useBoardEnv,
  type BoardCapabilities,
  type BoardEnv,
  type BoardSection,
} from "@/components/activities/activity-row-parts";
import { ActivitySeriesSheet, useSeriesRule } from "@/components/activities/activity-series-sheet";
import { DeleteActivityDialog } from "@/components/activities/delete-activity-dialog";
import { NextMissingBar } from "@/components/activities/next-missing-bar";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/users/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge } from "@/components/ui/status-badge";
import { activityStatus, isJoint, rowsOfSections, sectionFigure, sectionsOf } from "@/lib/activities/board";
import { percent } from "@/lib/activities/format";
import { hasRealCoordinates, PLATFORM_HYBRID, PLATFORM_IN_PERSON, PLATFORM_VIRTUAL } from "@/lib/activities/form";
import { activityDetailPath, normalizeActivities, parseRoster, parseSeriesSessions } from "@/lib/activities/helpers";
import type { Period } from "@/lib/activities/period";
import { groupRoster } from "@/lib/activities/roll";
import { formatDateLabel, formatLongDayLabel, formatRangeLabel, weekdayLong } from "@/lib/activities/view";
import {
  getAttendanceRoster,
  listActivitiesFromClient,
  type Activity,
  type ActivitySeriesSummary,
  type AttendanceRosterMember,
} from "@/lib/api/activities";
import { cn } from "@/lib/utils";

function GroupLabel({ children, right, id }: { children: ReactNode; right?: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="flex items-baseline justify-between gap-3 px-1 text-sm font-semibold tracking-tight">
      <span>{children}</span>
      {right}
    </h2>
  );
}

function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("divide-y rounded-xl border bg-card", className)}>{children}</div>;
}

/** Label on the left, value right-aligned (mockup `vrow`); stacked on phones. */
function VRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 px-4 py-3 text-sm max-sm:grid-cols-1 max-sm:gap-1">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-col items-end gap-0.5 text-right font-medium max-sm:items-start max-sm:text-left">
        {children}
      </div>
    </div>
  );
}

const Sub = ({ children }: { children: ReactNode }) => (
  <span className="text-xs font-normal text-muted-foreground">{children}</span>
);

function totals(activity: Activity) {
  let present = 0;
  let expected = 0;
  for (const id of sectionsOf(activity)) {
    const figure = sectionFigure(activity, id);
    present += figure.present ?? 0;
    expected += figure.expected ?? 0;
  }
  return { present, expected };
}

/** Mockup `detailSummary`: each section's figure (and «Faltaron» for one section) and how it counts in the report. */
function DetailSummary({ activity, today, quarterText }: { activity: Activity; today: string; quarterText: string }) {
  const t = useTranslations("people.activities.detail");
  const env = useBoardEnv();
  const status = activityStatus(activity, today);
  const joint = isJoint(activity);
  if (!joint && status !== "taken") return null;
  const cells = sectionsOf(activity).map((id) => {
    const section = env.sections.get(id);
    const figure = sectionFigure(activity, id);
    const expected = figure.expected ?? 0;
    const value =
      status === "taken" ? (
        <>
          {figure.present ?? 0}
          <span className="text-base font-normal text-muted-foreground"> {t("ofTotal", { total: expected })}</span>
        </>
      ) : (
        "—"
      );
    const small =
      status === "taken"
        ? expected
          ? t("shareOfSection", { value: percent((figure.present ?? 0) / expected) })
          : t("nobodyExpected")
        : status === "upcoming"
          ? t("peopleExpected", { count: expected })
          : t("missingExpected", { count: expected });
    return (
      <div key={id} className="flex flex-col gap-1 px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <SectionLogo section={section} size={18} />
          {section?.name}
        </span>
        <b className="text-2xl font-semibold tabular-nums">{value}</b>
        <small className="text-xs text-muted-foreground tabular-nums">{small}</small>
      </div>
    );
  });
  if (!joint) {
    const all = totals(activity);
    cells.push(
      <div key="missed" className="flex flex-col gap-1 px-4 py-3">
        <span className="text-xs text-muted-foreground">{t("missed")}</span>
        <b className="text-2xl font-semibold tabular-nums">{Math.max(0, all.expected - all.present)}</b>
        <small className="text-xs text-muted-foreground">{t("ofPeopleExpected", { count: all.expected })}</small>
      </div>,
    );
  }
  const owner = env.sections.get(sectionsOf(activity)[0] ?? 0)?.name ?? "";
  return (
    <div className="space-y-2">
      <section
        aria-label={t("summaryLabel")}
        className="grid divide-x rounded-xl border bg-card max-sm:grid-cols-1 max-sm:divide-x-0 max-sm:divide-y"
        style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
      >
        {cells}
      </section>
      <p className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
        <FileSearch className="size-3.5" aria-hidden />
        {t("reportNote", {
          who: joint ? "each" : "one",
          section: owner,
          quarter: quarterText.charAt(0).toLocaleLowerCase() + quarterText.slice(1),
          taken: status === "taken" ? "yes" : "no",
        })}
      </p>
    </div>
  );
}

function PeopleList({ people }: { people: Array<{ id: string; name: string; image: string | null; sub?: string }> }) {
  return (
    <ul className={PEOPLE_GRID}>
      {people.map((person) => (
        <li key={person.id} className="flex items-center gap-3 px-2 py-2">
          <UserAvatar src={person.image} name={person.name} size={28} />
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-sm font-medium">{person.name}</b>
            {person.sub ? <small className="truncate text-xs text-muted-foreground">{person.sub}</small> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Attendance block of the detail (mockup `readHTML`). Who can take the roll
 * gets the roster (expected people, «Faltaron»); read-only readers get the
 * names of who came from the payload and never ask for the roster.
 */
function AttendanceBlock({
  activity,
  today,
  quarterText,
  canRoll,
  onStartRoll,
}: {
  activity: Activity;
  today: string;
  quarterText: string;
  canRoll: boolean;
  onStartRoll: () => void;
}) {
  const t = useTranslations("people.activities.detail");
  const tRoll = useTranslations("people.activities.roll");
  const env = useBoardEnv();
  const secondary = useSecondary();
  const [tab, setTab] = useState<"came" | "missing">("came");
  const status = activityStatus(activity, today);
  const roster = useQuery({
    queryKey: rosterKey(activity.activity_id),
    queryFn: async () => parseRoster(await getAttendanceRoster(activity.activity_id)),
    enabled: canRoll,
    staleTime: 0,
    retry: false,
  });
  const all = totals(activity);
  const came = new Set(activity.attendees ?? []);
  const members: AttendanceRosterMember[] = roster.data ?? [];
  const joint = isJoint(activity);

  const grouped = (list: AttendanceRosterMember[]) =>
    groupRoster(
      activity,
      [...list].sort((a, b) => a.name.localeCompare(b.name, env.locale)),
    ).map((group) => (
      <div key={group.sectionId} className="space-y-1">
        {joint ? (
          <div className="flex items-center gap-1.5 px-2 pt-2 text-xs font-semibold text-muted-foreground">
            <SectionLogo section={env.sections.get(group.sectionId)} size={16} />
            {env.sections.get(group.sectionId)?.name}
            <span className="font-normal tabular-nums">{group.members.length}</span>
          </div>
        ) : null}
        <PeopleList
          people={group.members.map((member) => ({
            id: member.user_id,
            name: member.name,
            image: member.user_image,
            sub:
              [
                secondary(member, group.sectionId),
                member.rsvp && activity.platform !== PLATFORM_IN_PERSON
                  ? member.rsvp === "going"
                    ? tRoll("rsvpGoing")
                    : tRoll("rsvpNotGoing")
                  : "",
              ]
                .filter(Boolean)
                .join(" · ") || undefined,
          }))}
        />
      </div>
    ));

  const expectedList =
    canRoll && members.length ? (
      <details className="group rounded-lg">
        <summary className="cursor-pointer px-1 py-1 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          {t("seeExpected", { count: members.length })}
        </summary>
        <div className="pt-2">{grouped(members)}</div>
      </details>
    ) : null;

  const rollButton = (label: string, variant: "default" | "outline") =>
    canRoll ? (
      <Button type="button" variant={variant} size="sm" onClick={onStartRoll}>
        <ListChecks aria-hidden />
        {label}
      </Button>
    ) : null;

  const big = (value: ReactNode, label: ReactNode, action?: ReactNode) => (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col">
        <b className="text-3xl font-semibold tabular-nums">{value}</b>
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      {action}
    </div>
  );

  if (status === "upcoming") {
    return (
      <div className="@container space-y-3 p-4">
        {big(all.expected, t("peopleExpectedLabel", { count: all.expected }))}
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Calendar className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("rollOnDay", { multi: activity.activity_end_date && activity.activity_end_date > (activity.activity_date ?? "") ? "yes" : "no" })}
        </p>
        {expectedList}
      </div>
    );
  }
  if (status === "today" || status === "missing") {
    const warn = status === "missing";
    return (
      <div className="@container space-y-3 p-4">
        <div
          role="note"
          className={cn("flex gap-2.5 rounded-lg p-3 text-sm", warn ? "bg-warning-soft text-warning-foreground" : "bg-info-soft")}
        >
          {warn ? <AlertCircle className="mt-0.5 size-[18px] shrink-0" aria-hidden /> : <Clock className="mt-0.5 size-[18px] shrink-0" aria-hidden />}
          <div>
            <b className="font-semibold">{warn ? t("missingTitle") : t("todayTitle", { time: activity.activity_time ?? "" })}</b>
            <p className="text-muted-foreground">
              {warn ? t("missingText", { quarter: quarterText.charAt(0).toLocaleLowerCase() + quarterText.slice(1) }) : t("todayText")}
            </p>
          </div>
        </div>
        {big(all.expected, t("peopleExpectedLabel", { count: all.expected }), rollButton(tRoll("title"), "default"))}
        {expectedList}
      </div>
    );
  }

  // Taken.
  const missed = Math.max(0, all.expected - all.present);
  const cameMembers = members.filter((member) => came.has(member.user_id));
  const missingMembers = members.filter((member) => !came.has(member.user_id));
  // The payload keeps the order the roll was saved in; readers expect names A to Z.
  const profiles = [...(activity.attendee_profiles ?? [])].sort((a, b) => a.name.localeCompare(b.name, env.locale));
  return (
    <div className="@container space-y-3 p-4">
      {big(
        <>
          {all.present} <span className="text-lg font-normal text-muted-foreground">{t("ofTotal", { total: all.expected })}</span>
        </>,
        all.present === 0 ? t("nobodyCame") : t("cameMissed", { missed }),
        rollButton(tRoll("correct"), "outline"),
      )}
      {joint ? (
        <>
          <ul className="divide-y rounded-lg border text-sm">
            {sectionsOf(activity).map((id) => {
              const figure = sectionFigure(activity, id);
              return (
                <li key={id} className="flex items-center gap-2 px-3 py-2">
                  <SectionLogo section={env.sections.get(id)} size={16} />
                  <span className="flex-1">{env.sections.get(id)?.name}</span>
                  <b className="font-semibold tabular-nums">
                    {figure.present ?? 0} {t("ofTotal", { total: figure.expected ?? 0 })}
                  </b>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">{t("eachSectionHint")}</p>
        </>
      ) : null}
      {canRoll && roster.isSuccess ? (
        <>
          <div className="inline-flex rounded-lg bg-muted p-0.5" role="tablist" aria-label={t("attendance")}>
            {(["came", "missing"] as const).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className="h-8 rounded-md px-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-selected:bg-card aria-selected:font-semibold aria-selected:text-foreground aria-selected:shadow-card"
              >
                {key === "came" ? t("tabCame") : t("tabMissed")}{" "}
                <span className="tabular-nums">{key === "came" ? cameMembers.length : missingMembers.length}</span>
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {(tab === "came" ? cameMembers : missingMembers).length ? (
              grouped(tab === "came" ? cameMembers : missingMembers)
            ) : (
              <p className="py-4 text-sm text-muted-foreground">{tab === "came" ? t("nobodyPresent") : t("nobodyMissed")}</p>
            )}
          </div>
        </>
      ) : profiles.length ? (
        <div className="space-y-1">
          <h3 className="px-1 text-xs font-semibold text-muted-foreground">
            {t("tabCame")} <span className="font-normal tabular-nums">{profiles.length}</span>
          </h3>
          <PeopleList people={profiles.map((profile) => ({ id: profile.user_id, name: profile.name, image: profile.user_image }))} />
        </div>
      ) : null}
    </div>
  );
}

export type ActivityDetailProps = {
  activity: Activity;
  clubName: string;
  sections: BoardSection[];
  capabilities: BoardCapabilities;
  today: string;
  listHref: string;
  /** The activity's calendar quarter: the report it counts in and the «Siguiente sin lista» scope. */
  quarter: Period;
  quarterText: string;
  series: ActivitySeriesSummary | null;
  /** `?pasar=1`: open the roll right away (from «Siguiente sin lista»). */
  startRoll: boolean;
};

/** The detail page body (mockup `detail`). */
export function ActivityDetail({
  activity,
  clubName,
  sections,
  capabilities,
  today,
  listHref,
  quarter,
  quarterText,
  series,
  startRoll,
}: ActivityDetailProps) {
  const t = useTranslations("people.activities.detail");
  const tScreen = useTranslations("people.activities.screen");
  const tList = useTranslations("people.activities.list");
  const tAud = useTranslations("activities.audience");
  const tModes = useTranslations("people.activities.modalities");
  const locale = useLocale();
  const router = useRouter();
  const ruleText = useSeriesRule();
  const [rolling, setRolling] = useState(startRoll && capabilities.attendance);
  const [saved, setSaved] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seriesOpen, setSeriesOpen] = useState(false);

  const env = useMemo<BoardEnv>(
    () => ({
      locale,
      today,
      capabilities,
      sections: new Map(sections.map((section) => [section.id, section])),
      sectionMembers: new Map(),
      focus: null,
      onTakeRoll: () => setRolling(true),
      onDelete: () => setDeleting(true),
      onOpenSeries: () => setSeriesOpen(true),
      newHref: () => listHref,
    }),
    [locale, today, capabilities, sections, listHref],
  );

  // «Siguiente sin lista» from the detail: the activity's quarter, the visible sections.
  const queue = useQuery({
    queryKey: ["activities", "missing-queue", activity.club_id, quarter.from, quarter.to, saved?.activity_id ?? 0],
    queryFn: async () =>
      rowsOfSections(
        normalizeActivities(
          await listActivitiesFromClient(activity.club_id, {
            from: quarter.from,
            to: quarter.to,
            include: "section_attendance",
            active: true,
            limit: 100,
          }),
        ),
        sections.map((section) => section.id),
      ),
    enabled: saved !== null,
    staleTime: 0,
    retry: false,
  });

  const status = activityStatus(activity, today);
  const joint = isJoint(activity);
  const inSeries = Boolean(activity.activity_series_id || activity.series);
  const readOnly = !capabilities.create && !capabilities.update && !capabilities.delete && !capabilities.attendance;
  const owner = env.sections.get(sectionsOf(activity)[0] ?? 0);
  const sessions = parseSeriesSessions(series?.sessions).filter((session) => session.active);
  const sessionIndex = sessions.findIndex((session) => session.activity_id === activity.activity_id);

  const platform = activity.platform ?? PLATFORM_IN_PERSON;
  const place = activity.activity_place.trim();
  const mapsUrl = hasRealCoordinates(activity.lat, activity.long)
    ? `https://maps.google.com/?q=${activity.lat},${activity.long}`
    : place
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
      : null;
  const end = activity.activity_end_date && activity.activity_end_date > (activity.activity_date ?? "") ? activity.activity_end_date : null;
  const typeName = activity.activity_type?.name ?? tScreen("noType");
  const audience = activity.audience ?? "all";

  const actions = (
    <>
      {readOnly ? <StatusBadge intent="neutral" icon={Eye} label={tScreen("readOnly")} /> : null}
      {/* Stays while the roll is open, as the mockup: it leads to the roll below. */}
      {capabilities.attendance && status === "missing" ? (
        <Button
          type="button"
          size="sm"
          aria-controls={rolling ? "asistencia-panel" : undefined}
          onClick={() => {
            setRolling(true);
            document.getElementById("asistencia")?.scrollIntoView?.({ block: "start" });
          }}
        >
          <ListChecks aria-hidden />
          {tScreen("takeRoll")}
        </Button>
      ) : null}
      {capabilities.update ? (
        <Button asChild size="sm" variant={status === "upcoming" || status === "today" ? "default" : "outline"}>
          <Link href={`${activityDetailPath(activity.activity_id)}/edit`}>
            <Pencil aria-hidden />
            {tList("edit")}
          </Link>
        </Button>
      ) : null}
      {inSeries || capabilities.delete ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon-sm" aria-label={t("moreActions")}>
              <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {inSeries ? (
              <DropdownMenuItem onSelect={() => setSeriesOpen(true)}>
                <Repeat aria-hidden />
                {tScreen("viewSeries")}
              </DropdownMenuItem>
            ) : null}
            {capabilities.delete ? (
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                {inSeries ? t("deleteSession") : tList("delete")}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </>
  );

  const subtitle = (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{clubName}</span>
      <span className="inline-flex items-center gap-1.5">
        {joint ? <SectionLogos ids={sectionsOf(activity)} size={18} /> : <SectionLogo section={owner} size={18} />}
        {joint ? tScreen("jointAll") : owner?.name}
      </span>
      <span>{typeName}</span>
      {inSeries ? (
        <span className="inline-flex items-center gap-1">
          <Repeat className="size-3.5" aria-hidden />
          {t("seriesSession")}
        </span>
      ) : null}
    </span>
  );

  return (
    <BoardEnvProvider value={env}>
      <div className="space-y-6">
        {/* The shared DetailHeader takes a plain title; the mockup puts the state chip on the h1 line. */}
        <div className="space-y-3">
          <PageHeader breadcrumbs={[{ label: tScreen("activities"), href: listHref }, { label: activity.name }]} />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">{activity.name}</h1>
                <ActivityStateBadge activity={activity} today={today} />
              </div>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>
          </div>
        </div>
        <DetailSummary activity={activity} today={today} quarterText={quarterText} />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-2">
            <GroupLabel
              id="asistencia"
              right={<small className="text-xs font-normal text-muted-foreground">{t("countsIn", { who: joint ? "each" : "one" })}</small>}
            >
              {t("attendance")}
            </GroupLabel>
            <Group>
              {rolling && capabilities.attendance ? (
                <div id="asistencia-panel" className="flex flex-col p-4">
                  <RollEditor
                    scroll={false}
                    activity={activity}
                    sections={env.sections}
                    onClose={() => setRolling(false)}
                    onSaved={(done) => {
                      setRolling(false);
                      setSaved(done);
                      router.refresh();
                    }}
                  />
                </div>
              ) : (
                <AttendanceBlock
                  activity={activity}
                  today={today}
                  quarterText={quarterText}
                  canRoll={capabilities.attendance}
                  onStartRoll={() => setRolling(true)}
                />
              )}
            </Group>
          </div>
          <div className="space-y-6">
            <div className="space-y-2">
              <GroupLabel>{t("data")}</GroupLabel>
              <Group>
                {activity.description ? <p className="px-4 py-3 text-sm whitespace-pre-line">{activity.description}</p> : null}
                <VRow label={t("date")}>
                  {end ? (
                    <>
                      {formatRangeLabel(activity.activity_date ?? end, end, locale, true)}
                      <Sub>
                        {tScreen("multiDay", {
                          from: weekdayLong(activity.activity_date ?? end, locale),
                          to: weekdayLong(end, locale),
                        })}
                      </Sub>
                    </>
                  ) : activity.activity_date ? (
                    formatLongDayLabel(activity.activity_date, locale)
                  ) : (
                    "—"
                  )}
                </VRow>
                <VRow label={t("time")}>
                  <span className="tabular-nums">{activity.activity_time ?? "—"}</span>
                </VRow>
                <VRow label={t("type")}>{typeName}</VRow>
                {activity.created_by_name ? (
                  <VRow label={t("createdBy")}>
                    <span className="inline-flex items-center gap-2">
                      <UserAvatar src={activity.created_by_image ?? null} name={activity.created_by_name} size={22} />
                      {activity.created_by_name}
                    </span>
                  </VRow>
                ) : null}
              </Group>
            </div>
            <div className="space-y-2">
              <GroupLabel>{t("audienceGroup")}</GroupLabel>
              <Group>
                <VRow label={joint ? t("participate") : t("section")}>
                  {joint ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <SectionLogos ids={sectionsOf(activity)} size={18} />
                        {tScreen("jointAll")}
                      </span>
                      <Sub>
                        {t("participateSub", {
                          sections: sectionsOf(activity)
                            .map((id) => env.sections.get(id)?.name ?? "")
                            .filter(Boolean)
                            .join(", "),
                          owner: owner?.name ?? "",
                        })}
                      </Sub>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <SectionLogo section={owner} size={18} />
                      {owner?.name ?? "—"}
                    </span>
                  )}
                </VRow>
                <VRow label={t("forWhom")}>
                  {tAud(audience)}
                  <Sub>{t(audience === "board" ? "helpBoard" : audience === "classes" ? "helpClasses" : "helpAll")}</Sub>
                </VRow>
                {audience === "classes" ? (
                  <VRow label={t("classes")}>
                    {activityAudienceText(activity, { all: tAud("all"), board: tAud("board"), classes: tAud("classes") })}
                  </VRow>
                ) : null}
              </Group>
            </div>
            <div className="space-y-2">
              <GroupLabel>{t("placeGroup")}</GroupLabel>
              <Group>
                <VRow label={t("mode")}>
                  {platform === PLATFORM_VIRTUAL ? tModes("virtual") : platform === PLATFORM_HYBRID ? tModes("hybrid") : tModes("inPerson")}
                </VRow>
                {platform !== PLATFORM_VIRTUAL ? (
                  <VRow label={t("place")}>
                    {place || "—"}
                    {mapsUrl ? (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 text-sm font-normal text-primary underline-offset-4 hover:underline"
                      >
                        {t("openMap")}
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : null}
                  </VRow>
                ) : null}
                {platform !== PLATFORM_IN_PERSON ? (
                  <VRow label={t("meetLink")}>
                    {activity.link_meet ? (
                      <a
                        href={activity.link_meet}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-fit items-center gap-1 break-all text-primary underline-offset-4 hover:underline"
                      >
                        {activity.link_meet.replace(/^https?:\/\//, "")}
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                      </a>
                    ) : (
                      <span className="font-normal text-muted-foreground">{t("noLink")}</span>
                    )}
                  </VRow>
                ) : null}
              </Group>
            </div>
            {inSeries ? (
              <div className="space-y-2">
                <GroupLabel
                  right={
                    <Button type="button" variant="link" size="sm" className="h-auto p-0 font-medium" onClick={() => setSeriesOpen(true)}>
                      {tScreen("viewSeries")}
                    </Button>
                  }
                >
                  {t("seriesGroup")}
                </GroupLabel>
                <Group>
                  <VRow label={t("rule")}>
                    {series
                      ? t("ruleText", {
                          rule: ruleText(series),
                          date: series.until_date ? formatDateLabel(series.until_date.slice(0, 10), locale) : "—",
                          count: sessions.length,
                        })
                      : activity.series
                        ? ruleText(activity.series)
                        : "—"}
                  </VRow>
                  {sessionIndex >= 0 ? (
                    <VRow label={t("thisSession")}>
                      <span className="tabular-nums">{t("sessionOf", { index: sessionIndex + 1, total: sessions.length })}</span>
                      <Sub>{t("sessionIndependent")}</Sub>
                    </VRow>
                  ) : null}
                </Group>
              </div>
            ) : null}
            {activity.image ? (
              <div className="space-y-2">
                <GroupLabel>{t("image")}</GroupLabel>
                <Group className="p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from the API, any host */}
                  <img src={activity.image} alt={t("imageAlt", { name: activity.name })} className="w-full rounded-lg object-cover" />
                </Group>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <DeleteActivityDialog
        open={deleting}
        onOpenChange={setDeleting}
        activity={activity}
        today={today}
        onOpenSeries={capabilities.delete ? () => setSeriesOpen(true) : undefined}
        onSuccess={() => {
          setDeleting(false);
          router.push(listHref);
          router.refresh();
        }}
      />
      <ActivitySeriesSheet
        activity={seriesOpen ? activity : null}
        clubId={activity.club_id}
        sectionName={joint ? tScreen("jointAll") : (owner?.name ?? "")}
        canCreate={capabilities.create}
        canDelete={capabilities.delete}
        today={today}
        onOpenChange={setSeriesOpen}
        onChanged={({ cancelledCurrent }) => {
          if (cancelledCurrent) {
            setSeriesOpen(false);
            router.push(listHref);
          }
          router.refresh();
        }}
      />
      {saved ? (
        <NextMissingBar
          saved={saved}
          rows={queue.data ?? [activity]}
          today={today}
          where={tScreen("nextWhere", { kind: quarter.kind })}
          onNext={(next) => {
            setSaved(null);
            router.push(`${activityDetailPath(next.activity_id)}?pasar=1`);
          }}
          onDismiss={() => setSaved(null)}
        />
      ) : null}
    </BoardEnvProvider>
  );
}
