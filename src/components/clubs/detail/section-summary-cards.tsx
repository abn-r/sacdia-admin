"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { ExceptionStatus } from "@/components/shared/exception-status";
import { sectionReadiness, uniqueMemberCount } from "@/lib/clubs/detail-members";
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
  onSelect,
  onKeyDown,
  children,
}: {
  selected: boolean;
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
        "flex min-w-0 flex-col gap-2 rounded-xl bg-card p-4 text-left shadow-card transition-shadow",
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
          <span className="font-semibold">{t("allClub")}</span>
          <span className="text-muted-foreground text-sm tabular-nums">
            {t("membersCount", { count: people })}
          </span>
          <span className="text-muted-foreground text-sm">
            {t("activeSections", { count: activeSections })}
          </span>
        </Card>
      ) : null}
      {groups.map((group) => {
        const director = findSectionDirectorMember(group.members);
        const readiness = sectionReadiness(group.members);
        const active = group.active !== false;
        return (
          <Card
            key={group.sectionId}
            selected={value === group.sectionId}
            onSelect={() => onChange(group.sectionId)}
            onKeyDown={(e) => move(e, group.sectionId)}
          >
            <span className="flex items-center gap-2">
              <span className="truncate font-semibold">{group.sectionName}</span>
              <ExceptionStatus<"active" | "inactive">
                value={active ? "active" : "inactive"}
                normal={["active"]}
                labels={{ active: tSections("active"), inactive: tSections("inactive") }}
                intents={{ inactive: "neutral" }}
              />
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">
              {t("membersCount", { count: uniqueMemberCount(group.members) })}
            </span>
            <span className="truncate text-sm">
              {director ? (
                t("director", { name: director.name })
              ) : (
                <span className="text-muted-foreground">{t("noDirector")}</span>
              )}
            </span>
            {readiness.total > 0 ? (
              <span className="mt-1 block space-y-1.5">
                <span className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">{t("readiness")}</span>
                  <span className="font-medium tabular-nums">
                    {t("readinessValue", { ready: readiness.ready, total: readiness.total })}
                  </span>
                </span>
                {/* A bar of spans: a <div> progressbar is not allowed inside a button. The text above carries the value. */}
                <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-primary-track">
                  <span
                    className="block h-full rounded-full bg-primary-solid"
                    style={{ width: `${Math.round((readiness.ready / readiness.total) * 100)}%` }}
                  />
                </span>
              </span>
            ) : (
              <span className="mt-1 text-muted-foreground text-sm">{t("noClasses")}</span>
            )}
          </Card>
        );
      })}
    </div>
  );
}
