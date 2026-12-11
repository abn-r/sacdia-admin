"use client";

import { createContext, useContext } from "react";
import { AlertCircle, Calendar, CheckCircle2, Clock, Eye, ListChecks, Pencil, Repeat, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { RowActions, type RowAction } from "@/components/shared/row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  activityStatus,
  figureSections,
  isJoint,
  sectionFigure,
  sectionsOf,
  type ActivityStatus,
} from "@/lib/activities/board";
import { weekdayShort } from "@/lib/activities/format";
import { activityDetailPath } from "@/lib/activities/helpers";
import { activityPhase, formatDayLabel, formatRangeLabel } from "@/lib/activities/view";
import type { Activity } from "@/lib/api/activities";
import { cn } from "@/lib/utils";

export type BoardSection = { id: number; name: string; logoSrc: string | null };

export type BoardCapabilities = {
  create: boolean;
  update: boolean;
  delete: boolean;
  /** Take or correct the roll: `attendance:manage` and `activities:update`. */
  attendance: boolean;
};

export function isReadOnly(capabilities: BoardCapabilities): boolean {
  return !capabilities.create && !capabilities.update && !capabilities.delete && !capabilities.attendance;
}

/** What every row of the three views needs, set once by the board. */
export type BoardEnv = {
  locale: string;
  today: string;
  capabilities: BoardCapabilities;
  sections: ReadonlyMap<number, BoardSection>;
  /** Current members per visible section (`section_members`); a section is missing while the API does not send it. */
  sectionMembers: ReadonlyMap<number, number>;
  /** The section in focus (section tab), or null for the whole club. */
  focus: number | null;
  onTakeRoll: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  /** Opens the series sheet of a session. */
  onOpenSeries: (activity: Activity) => void;
  /** Link of «Nueva actividad», optionally for one section. */
  newHref: (sectionId: number | null) => string;
};

const BoardEnvContext = createContext<BoardEnv | null>(null);
export const BoardEnvProvider = BoardEnvContext.Provider;

export function useBoardEnv(): BoardEnv {
  const env = useContext(BoardEnvContext);
  if (!env) throw new Error("useBoardEnv needs a BoardEnvProvider");
  return env;
}

export function useScreenT() {
  return useTranslations("people.activities.screen");
}

export function SectionLogo({ section, size = 16 }: { section: BoardSection | undefined; size?: number }) {
  if (!section?.logoSrc) return null;
  return <LogoMark src={section.logoSrc} size={size} />;
}

/** Logos of a joint activity's sections, side by side. */
export function SectionLogos({ ids, size = 14 }: { ids: number[]; size?: number }) {
  const { sections } = useBoardEnv();
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" aria-hidden>
      {ids.map((id) => (
        <SectionLogo key={id} section={sections.get(id)} size={size} />
      ))}
    </span>
  );
}

/** «Sección» column: logo and name, or every logo of a joint activity. */
export function SectionCell({ activity, size = 18 }: { activity: Activity; size?: number }) {
  const { sections } = useBoardEnv();
  const t = useScreenT();
  const ids = sectionsOf(activity);
  if (ids.length > 1) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1.5" title={ids.map((id) => sections.get(id)?.name ?? "").join(", ")}>
        <SectionLogos ids={ids} size={size} />
        <span className="truncate text-sm font-medium text-foreground">{t("jointAll")}</span>
      </span>
    );
  }
  const section = sections.get(ids[0] ?? 0);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={section?.name}>
      <SectionLogo section={section} size={size} />
      <span className="truncate text-sm">{section?.name ?? "—"}</span>
    </span>
  );
}

export function DateCell({ activity }: { activity: Activity }) {
  const { locale } = useBoardEnv();
  const t = useScreenT();
  const start = activity.activity_date ?? "";
  const end = activity.activity_end_date && activity.activity_end_date > start ? activity.activity_end_date : null;
  if (!start) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-col">
      <b className="font-semibold tabular-nums">
        {end ? formatRangeLabel(start, end, locale) : formatDayLabel(start, locale)}
      </b>
      <small className="text-xs text-muted-foreground tabular-nums">
        {end ? `${t("multiDay", { from: weekdayShort(start, locale), to: weekdayShort(end, locale) })}${activity.activity_time ? " · " : ""}` : ""}
        {activity.activity_time ?? ""}
      </small>
    </div>
  );
}

/** «Serie semanal» / «Serie cada N días»; plain «Serie» while the API does not send the rule. */
export function seriesLabel(activity: Activity, t: ReturnType<typeof useScreenT>): string {
  const series = activity.series;
  if (series?.kind === "weekly") return t("seriesWeekly");
  if (series?.kind === "interval" && series.interval_days) return t("seriesEvery", { days: series.interval_days });
  return t("series");
}

/** Type · Serie · audience · «Con todo el club». */
export function TypeLine({ activity, withJoint = true }: { activity: Activity; withJoint?: boolean }) {
  const t = useScreenT();
  const tAudience = useTranslations("activities.audience");
  const bits: React.ReactNode[] = [];
  bits.push(<span key="type">{activity.activity_type?.name ?? t("noType")}</span>);
  if (activity.activity_series_id || activity.series) {
    bits.push(
      <span key="series" className="inline-flex items-center gap-1">
        <Repeat className="size-3" aria-hidden />
        {seriesLabel(activity, t)}
      </span>,
    );
  }
  if (activity.audience && activity.audience !== "all") {
    bits.push(<span key="aud">{tAudience(activity.audience)}</span>);
  }
  if (withJoint && isJoint(activity)) {
    bits.push(
      <span key="joint" className="inline-flex items-center gap-1 font-medium text-foreground">
        <SectionLogos ids={sectionsOf(activity)} size={14} />
        {t("jointAll")}
      </span>,
    );
  }
  return (
    <small className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      {bits.map((bit, index) => (
        <span key={index} className="inline-flex items-center gap-1.5">
          {index > 0 ? <span aria-hidden>·</span> : null}
          {bit}
        </span>
      ))}
    </small>
  );
}

/** «9 de 12»; an unknown expected number (an activity without a date) reads «9 de —». */
function Count({ present, expected, label }: { present: number; expected: number | null; label: string }) {
  const t = useScreenT();
  return (
    <span className="inline-flex items-baseline gap-1 tabular-nums" aria-label={label}>
      <b className="font-semibold text-foreground">{present}</b>
      <span className="text-muted-foreground">{t("ofExpected", { expected: expected ?? "—" })}</span>
    </span>
  );
}

/** A section's «asistentes de la sección»: «9 de 12». */
export function SectionCount({ activity, sectionId }: { activity: Activity; sectionId: number }) {
  const t = useScreenT();
  const figure = sectionFigure(activity, sectionId);
  if (figure.present === null) return <span className="text-muted-foreground">—</span>;
  const label = t("countAria", { present: figure.present, expected: figure.expected ?? "—" });
  return <Count present={figure.present} expected={figure.expected} label={label} />;
}

/** One figure per participating section (or the focused one). */
export function Figures({ activity }: { activity: Activity }) {
  const { focus, sections } = useBoardEnv();
  const t = useScreenT();
  const ids = figureSections(activity, focus);
  if (ids.length === 1) return <SectionCount activity={activity} sectionId={ids[0]!} />;
  return (
    <ul className="flex flex-col gap-1">
      {ids.map((id) => {
        const section = sections.get(id);
        const figure = sectionFigure(activity, id);
        const name = section?.name ?? "";
        return (
          <li key={id} className="flex items-center gap-1.5">
            <SectionLogo section={section} size={16} />
            {figure.present === null ? (
              <span className="text-muted-foreground" aria-label={name}>—</span>
            ) : (
              <Count
                present={figure.present}
                expected={figure.expected}
                label={t("sectionCountAria", { section: name, present: figure.present, expected: figure.expected ?? "—" })}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

type ChipTone = "today" | "upcoming" | "missing" | "taken" | "empty";

const CHIP_VARIANT = {
  today: "soft",
  upcoming: "outline",
  missing: "soft-warning",
  taken: "soft-success",
  empty: "outline",
} as const;

/** Design decision «estado como chip teñido»: a tinted chip, the icon in the same ink. */
export function StateTint({ tone, icon: Icon, label }: { tone: ChipTone; icon: typeof Clock; label: string }) {
  return (
    <Badge
      variant={CHIP_VARIANT[tone]}
      className={cn("gap-1 px-2", tone === "missing" && "text-warning", (tone === "upcoming" || tone === "empty") && "text-muted-foreground")}
    >
      <Icon aria-hidden />
      {label}
    </Badge>
  );
}

/**
 * Mockup `stateChip`, for places without the board (detail, series sheet):
 * «Hoy», «Próxima», «Falta pasar lista» or «Lista pasada · N de M».
 */
export function ActivityStateBadge({ activity, today }: { activity: Activity; today: string }) {
  const t = useScreenT();
  const status = activityStatus(activity, today);
  if (status === "today") return <StateTint tone="today" icon={Clock} label={t("stateToday")} />;
  if (status === "upcoming") return <StateTint tone="upcoming" icon={Calendar} label={t("stateUpcoming")} />;
  if (status === "missing") return <StateTint tone="missing" icon={AlertCircle} label={t("missingChipRow")} />;
  let present = 0;
  let expected = 0;
  for (const id of sectionsOf(activity)) {
    const figure = sectionFigure(activity, id);
    present += figure.present ?? 0;
    expected += figure.expected ?? 0;
  }
  return (
<StateTint tone={present ? "taken" : "empty"} icon={CheckCircle2} label={t("stateTaken", { present, expected })} />
  );
}

export function StateChip({ activity }: { activity: Activity }) {
  const { today } = useBoardEnv();
  const t = useScreenT();
  const status = activityStatus(activity, today);
  if (status === "missing") return <StateTint tone="missing" icon={AlertCircle} label={t("missingChipRow")} />;
  if (status === "today") {
    return (
      <StateTint
        tone="today"
        icon={Clock}
        label={activity.activity_time ? t("todayAt", { time: activity.activity_time }) : t("stateToday")}
      />
    );
  }
  if (status === "upcoming") return <span className="text-sm text-muted-foreground">{t("upcomingSoon")}</span>;
  return null;
}

/**
 * «Asistentes de la sección» cell: the figure once taken, «Por venir», or the
 * missing / today chip with «Pasar lista» for who can take it.
 */
export function AttendanceCell({ activity, sectionId }: { activity: Activity; sectionId: number | null }) {
  const env = useBoardEnv();
  const t = useScreenT();
  const status = activityStatus(activity, env.today);
  if (status === "taken") {
    return sectionId === null ? <Figures activity={activity} /> : <SectionCount activity={activity} sectionId={sectionId} />;
  }
  if (status === "upcoming") return <StateChip activity={activity} />;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5 md:flex-nowrap">
      {status === "missing" ? <span className="text-muted-foreground" aria-hidden>—</span> : null}
      <StateChip activity={activity} />
      {env.capabilities.attendance ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => env.onTakeRoll(activity)}
          aria-label={t("takeRollFor", { name: activity.name, date: formatDayLabel(activity.activity_date ?? env.today, env.locale) })}
        >
          <ListChecks aria-hidden />
          {t("takeRoll")}
        </Button>
      ) : null}
    </span>
  );
}

/**
 * The row menu of the three views. Read-only roles get only «Ver detalle» and
 * «Ver la serie»; the rest follows the screen catalog capabilities.
 */
export function useRowActions(activity: Activity): RowAction[] {
  const env = useBoardEnv();
  const t = useScreenT();
  const tList = useTranslations("people.activities.list");
  const status: ActivityStatus = activityStatus(activity, env.today);
  const detail = activityDetailPath(activity.activity_id);
  return [
    { label: t("viewDetail"), icon: Eye, href: detail },
    {
      label: status === "taken" ? t("correctRoll") : t("takeRoll"),
      icon: ListChecks,
      onSelect: () => env.onTakeRoll(activity),
      hidden: !env.capabilities.attendance || status === "upcoming",
    },
    { label: tList("edit"), icon: Pencil, href: `${detail}/edit`, hidden: !env.capabilities.update },
    {
      label: t("viewSeries"),
      icon: Repeat,
      onSelect: () => env.onOpenSeries(activity),
      hidden: !activity.activity_series_id && !activity.series,
    },
    {
      label: tList("delete"),
      icon: Trash2,
      destructive: true,
      onSelect: () => env.onDelete(activity),
      hidden: !env.capabilities.delete,
    },
  ];
}

export function ActivityRowMenu({ activity }: { activity: Activity }) {
  const { locale, today } = useBoardEnv();
  const t = useScreenT();
  const actions = useRowActions(activity);
  return (
    <RowActions
      label={t("rowLabel", { name: activity.name, date: formatDayLabel(activity.activity_date ?? today, locale) })}
      actions={actions}
    />
  );
}

export function rowTone(activity: Activity, today: string): string {
  const status = activityStatus(activity, today);
  return cn(
    status === "missing" && "bg-muted/40",
    activityPhase(activity, today) === "past" && status !== "missing" && "[&_b]:text-foreground/80",
  );
}
