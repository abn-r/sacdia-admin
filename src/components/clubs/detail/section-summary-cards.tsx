"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Users } from "lucide-react";
import { ExceptionStatus } from "@/components/shared/exception-status";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import {
  clubReadiness,
  sectionLogoSrc,
  sectionReadiness,
  uniqueMemberCount,
} from "@/lib/clubs/detail-members";
import { findSectionDirectorMember, type SectionMembersGroup } from "@/lib/clubs/types";
import { cn } from "@/lib/utils";

/** "all" = the whole club; otherwise a section id. */
export type SectionSelection = "all" | number;

interface SectionSummaryCardsProps {
  groups: SectionMembersGroup[];
  value: SectionSelection;
  onChange: (value: SectionSelection) => void;
  /** Hide "Todo el club" when there is a single section to show. */
  showAll: boolean;
}

function Card({
  selected,
  muted = false,
  onSelect,
  onKeyDown,
  children,
}: {
  selected: boolean;
  /** An inactive section: dimmed, still selectable. */
  muted?: boolean;
  onSelect: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-xl bg-card p-3.5 text-left shadow-card transition-shadow",
        muted && "opacity-70",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "ring-2 ring-primary" : "hover:shadow-card-hover",
      )}
    >
      {children}
    </button>
  );
}

/**
 * The summary field: one card per section (people, director, readiness for
 * the investiture) and the whole club. A radio group: arrows move between
 * cards, one stop in the tab order.
 */
export function SectionSummaryCards({ groups, value, onChange, showAll }: SectionSummaryCardsProps) {
  const t = useTranslations("people.clubDetail.workspace");
  const tSections = useTranslations("clubs.detail.sections");
  const listRef = useRef<HTMLDivElement>(null);

  const options: SectionSelection[] = [
    ...(showAll ? (["all"] as const) : []),
    ...groups.map((group) => group.sectionId),
  ];

  function move(event: React.KeyboardEvent<HTMLButtonElement>, current: SectionSelection) {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (delta === 0) return;
    event.preventDefault();
    const index = options.indexOf(current);
    const next = options[(index + delta + options.length) % options.length]!;
    onChange(next);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[options.indexOf(next)]?.focus();
  }

  const people = new Set(
    groups.filter((group) => group.active !== false).flatMap((group) => group.members.map((m) => m.user_id)),
  ).size;
  const activeSections = groups.filter((group) => group.active !== false).length;

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={t("pickerLabel")}
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {showAll ? (
        <Card selected={value === "all"} onSelect={() => onChange("all")} onKeyDown={(e) => move(e, "all")}>
          <span className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-soft-foreground"
            >
              <Users className="size-4" />
            </span>
            <span className="truncate font-semibold">{t("allClub")}</span>
          </span>
          <BigCount count={people} unit={t("peopleUnit", { count: people })} />
          <span className="truncate text-muted-foreground text-sm">
            {t("activeSectionsOf", { active: activeSections, total: groups.length })}
          </span>
          <Readiness value={clubReadiness(groups)} />
        </Card>
      ) : null}
      {groups.map((group) => {
        const director = findSectionDirectorMember(group.members);
        const active = group.active !== false;
        const count = uniqueMemberCount(group.members);
        return (
          <Card
            key={group.sectionId}
            selected={value === group.sectionId}
            muted={!active}
            onSelect={() => onChange(group.sectionId)}
            onKeyDown={(e) => move(e, group.sectionId)}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <LogoMark src={sectionLogoSrc(group)} size={28} />
              <span className="min-w-0 flex-1 truncate font-semibold">{group.sectionName}</span>
              {active ? null : (
                <ExceptionStatus<"active" | "inactive">
                  value="inactive"
                  normal={["active"]}
                  labels={{ active: tSections("active"), inactive: tSections("inactive") }}
                  intents={{ inactive: "neutral" }}
                />
              )}
            </span>
            <BigCount count={count} unit={t("membersUnit", { count })} />
            <span className="truncate text-muted-foreground text-sm">
              {director ? t("director", { name: director.name }) : t("noDirector")}
            </span>
            <Readiness value={sectionReadiness(group.members)} />
          </Card>
        );
      })}
    </div>
  );
}

function BigCount({ count, unit }: { count: number; unit: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="font-semibold text-[1.625rem] leading-[1.875rem] tracking-tight tabular-nums">
        {count}
      </span>
      <span className="text-muted-foreground text-sm">{unit}</span>
    </span>
  );
}

function Readiness({ value }: { value: { ready: number; total: number } }) {
  const t = useTranslations("people.clubDetail.workspace");
  if (value.total === 0) {
    return <span className="text-muted-foreground text-xs">{t("noClasses")}</span>;
  }
  return (
    <span className="block space-y-1.5">
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{t("readiness")}</span>
        <span className="font-medium text-foreground tabular-nums">
          {t("readinessValue", { ready: value.ready, total: value.total })}
        </span>
      </span>
      {/* A bar of spans: a <div> progressbar is not allowed inside a button. The text above carries the value. */}
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-primary-track">
        <span
          className="block h-full rounded-full bg-primary-solid"
          style={{ width: `${Math.round((value.ready / value.total) * 100)}%` }}
        />
      </span>
    </span>
  );
}
