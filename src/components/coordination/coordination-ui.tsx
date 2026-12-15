"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  CalendarX2,
  CheckCircle2,
  Clock,
  Globe,
  Info,
  Lock,
  MinusCircle,
  UserX,
  type LucideIcon,
} from "lucide-react";

import { BarLegend, StackedBar, type BarSegment, type BarTone } from "@/components/shared/summary-field";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { CoordinationAssignment, CoordinationPerson } from "@/lib/api/coordination";
import {
  assignmentChipKey,
  personName,
  type AssignmentChipKey,
  type CoverageCounts,
  type CoverageKey,
} from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

type BadgeVariant = "outline" | "secondary" | "soft-info" | "soft-success" | "soft-warning";

export const USERS_HREF = "/dashboard/users";

/** `YYYY-MM-DD` as a date at UTC midnight (the backend's dates are plain days). */
function dayOf(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}

/** «12 ene 2026» and, inside the year of `today`, «31 dic». */
export function useCoordinationDates() {
  const format = useFormatter();
  const long = (iso: string | null | undefined) =>
    iso ? format.dateTime(dayOf(iso), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  const short = (iso: string | null | undefined, today: string) => {
    if (!iso) return "";
    if (iso.slice(0, 4) !== today.slice(0, 4)) return long(iso);
    return format.dateTime(dayOf(iso), { day: "numeric", month: "short", timeZone: "UTC" });
  };
  return { long, short };
}

/** «Desde 3 mar 2026 · hasta 31 dic 2026». */
export function useSinceText() {
  const t = useTranslations("coordination.dates");
  const { long } = useCoordinationDates();
  return (assignment: Pick<CoordinationAssignment, "start_date" | "end_date">) =>
    assignment.end_date
      ? t("sinceUntil", { start: long(assignment.start_date), end: long(assignment.end_date) })
      : t("since", { start: long(assignment.start_date) });
}

const CHIP: Record<AssignmentChipKey, { variant: BadgeVariant; icon: LucideIcon }> = {
  current: { variant: "outline", icon: CheckCircle2 },
  ending: { variant: "soft-warning", icon: CalendarX2 },
  scheduled: { variant: "soft-info", icon: Clock },
  ended: { variant: "secondary", icon: MinusCircle },
};

/** Words of an assignment's state: «Vigente», «Termina el 31 dic», «Programada», «Terminada». */
export function useAssignmentStatusLabel() {
  const t = useTranslations("coordination.status");
  const { short } = useCoordinationDates();
  return (assignment: CoordinationAssignment, today: string) => {
    const key = assignmentChipKey(assignment);
    if (key === "ending" && assignment.end_date) {
      return assignment.end_date === today ? t("endingToday") : t("ending", { date: short(assignment.end_date, today) });
    }
    return t(key === "ending" ? "current" : key);
  };
}

export function AssignmentStatusChip({ assignment, today }: { assignment: CoordinationAssignment; today: string }) {
  const label = useAssignmentStatusLabel();
  const key = assignmentChipKey(assignment);
  const { variant, icon: Icon } = CHIP[key];
  return (
    <Badge variant={variant} data-status={key}>
      <Icon aria-hidden />
      {label(assignment, today)}
    </Badge>
  );
}

const COVERAGE_CHIP: Record<CoverageKey, { variant: BadgeVariant; icon: LucideIcon; tone: BarTone }> = {
  with: { variant: "soft-success", icon: CheckCircle2, tone: "ramp-1" },
  onlyAll: { variant: "soft-info", icon: Globe, tone: "ramp-3" },
  none: { variant: "soft-warning", icon: UserX, tone: "gap" },
};

export const COVERAGE_ICON: Record<CoverageKey, LucideIcon> = {
  with: CheckCircle2,
  onlyAll: Globe,
  none: UserX,
};

/** Coverage of a section or a slot as a tinted chip; `label` replaces the state word («6 sin coordinador»). */
export function CoverageChip({ coverage, label }: { coverage: CoverageKey; label?: string }) {
  const t = useTranslations("coordination.coverage");
  const { variant, icon: Icon } = COVERAGE_CHIP[coverage];
  return (
    <Badge variant={variant} data-coverage={coverage}>
      <Icon aria-hidden />
      {label ?? t(coverage)}
    </Badge>
  );
}

export function ZoneStatusChip({ active }: { active: boolean }) {
  const t = useTranslations("coordination.zoneStatus");
  const Icon = active ? CheckCircle2 : MinusCircle;
  return (
    <Badge variant={active ? "outline" : "secondary"}>
      <Icon aria-hidden />
      {t(active ? "active" : "inactive")}
    </Badge>
  );
}

/** Segments of the three coverage states, in the order of the legend. */
export function useCoverageSegments() {
  const t = useTranslations("coordination.coverage");
  return (counts: Pick<CoverageCounts, "with" | "onlyAll" | "none">): BarSegment[] =>
    (["with", "onlyAll", "none"] as const).map((key) => ({
      key,
      label: t(key),
      value: counts[key],
      tone: COVERAGE_CHIP[key].tone,
    }));
}

export function CoverageBar({ counts, ariaLabel, className }: { counts: CoverageCounts; ariaLabel: string; className?: string }) {
  const segments = useCoverageSegments();
  return <StackedBar segments={segments(counts)} total={counts.total} ariaLabel={ariaLabel} className={className} />;
}

export function CoverageLegend({ counts }: { counts: CoverageCounts }) {
  const segments = useCoverageSegments();
  return <BarLegend items={segments(counts).map((s) => ({ ...s, value: s.value }))} />;
}

/** Short bar with «13 de 15» (zone header, table of fields). */
/**
 * Responsive tables (maqueta `.co-rtable`): below `sm` a row stops being a
 * table row and becomes a card of lines. Line 1 holds `main` (identity) and
 * `fig`/`end` (key figure or «…»); the `after` break closes it; `wide` takes a
 * whole line; `sub` cells flow on the next lines as small muted text; `hide`
 * disappears. From `sm` up every class is inert and the table stays a table.
 */
const RT_CELL = "max-sm:block max-sm:h-auto max-sm:border-0 max-sm:p-0! max-sm:whitespace-normal";
export const RT = {
  table: "max-sm:block",
  header: "max-sm:hidden",
  body: "max-sm:block",
  row: "max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2.5 max-sm:gap-y-1 max-sm:py-2.5 max-sm:pr-3 max-sm:pl-4 max-sm:after:order-3 max-sm:after:h-0 max-sm:after:basis-full max-sm:after:content-['']",
  /** A full-width row (group header) that is not split in lines. */
  groupRow: "max-sm:flex max-sm:px-4 max-sm:py-2",
  main: `${RT_CELL} max-sm:order-1 max-sm:min-w-0 max-sm:flex-1`,
  fig: `${RT_CELL} max-sm:order-2 max-sm:flex-none max-sm:text-right`,
  end: `${RT_CELL} max-sm:order-2 max-sm:w-auto! max-sm:flex-none`,
  wide: `${RT_CELL} max-sm:order-4 max-sm:min-w-0 max-sm:basis-full`,
  sub: `${RT_CELL} max-sm:order-4 max-sm:text-left max-sm:text-muted-foreground max-sm:text-xs max-sm:leading-[18px]`,
  hide: "max-sm:hidden",
} as const;

/** Visible label before a `sub` value on mobile (the header row is hidden there). */
export function MobileLabel({ children }: { children: ReactNode }) {
  return <span className="mr-1 sm:hidden">{children}</span>;
}

export function MiniCoverage({ counts, className }: { counts: CoverageCounts; className?: string }) {
  const t = useTranslations("coordination.summary");
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <CoverageBar
        counts={counts}
        ariaLabel={t("barLabel", { with: counts.with, onlyAll: counts.onlyAll, none: counts.none })}
        className="w-full min-w-24 max-w-48 flex-1"
      />
      <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
        {t("ofTotal", { with: counts.with, total: counts.total })}
      </span>
    </span>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Avatar + name (opens the person sheet when `onOpen` is given) + second line. */
export function PersonCell({
  person,
  sub,
  onOpen,
  size = "default",
}: {
  person: CoordinationPerson;
  /** Second line; the email by default. */
  sub?: ReactNode;
  onOpen?: () => void;
  size?: "default" | "sm";
}) {
  const name = personName(person);
  const line = sub === undefined ? person.email : sub;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar size={size} aria-hidden>
        <AvatarFallback className="font-medium text-xs">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-col">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="truncate rounded-sm text-left font-medium text-foreground text-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {name}
          </button>
        ) : (
          <span className="truncate font-medium text-foreground text-sm">{name}</span>
        )}
        {line ? <span className="truncate text-muted-foreground text-xs">{line}</span> : null}
      </span>
    </span>
  );
}

export function Nobody({ text }: { text?: string }) {
  const t = useTranslations("coordination.zone");
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground text-sm">
      <UserX className="size-3.5" aria-hidden />
      {text ?? t("nobody")}
    </span>
  );
}

/** The one line about role vs. assignment (once per screen). */
export function RoleHelp({ showLink }: { showLink: boolean }) {
  const t = useTranslations("coordination.roleHelp");
  return (
    <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {t("text")}
        {showLink ? (
          <>
            {" "}
            <Link href={USERS_HREF} className="text-primary underline-offset-4 hover:underline">
              {t("link")}
            </Link>
          </>
        ) : null}
      </span>
    </p>
  );
}

export function ReadOnlyLine() {
  const t = useTranslations("coordination.header");
  return (
    <p className="flex items-center gap-1.5 text-muted-foreground text-sm" data-testid="coordination-read-only">
      <Lock className="size-3.5" aria-hidden />
      {t("readOnly")}
    </p>
  );
}

/** Heading of a group (A): label left, count right, the body in a card under it. */
export function GroupSection({
  id,
  title,
  meta,
  children,
  className,
}: {
  id: string;
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className={cn("min-w-0 scroll-mt-20 space-y-2", className)}>
      <h2
        id={`${id}-title`}
        tabIndex={-1}
        className="flex items-baseline justify-between gap-3 px-0.5 font-semibold text-foreground text-sm tracking-tight outline-none"
      >
        <span>{title}</span>
        {meta ? <span className="font-normal text-muted-foreground text-xs tabular-nums">{meta}</span> : null}
      </h2>
      <div className="overflow-hidden rounded-xl bg-card shadow-card">{children}</div>
    </section>
  );
}
