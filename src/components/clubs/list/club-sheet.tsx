"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";

import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import {
  StepBadge,
  useReportMonthName,
  useStepTexts,
  type ListYears,
} from "@/components/clubs/list/step-chip";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { getClubListId, type ClubListItem, type ClubListSection } from "@/lib/clubs/fetch-list";
import {
  activeSections,
  clubLocationLine,
  clubNextStep,
  isSectionActive,
  sectionTypeName,
} from "@/lib/clubs/list-rows";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";

/** «Yolanda Fuentes» → «Yolanda F.»: first name and the initial of the last one. */
export function shortPersonName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

function typingIn(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("input, textarea, select, [contenteditable='true']"))
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid text-sm">
      <dt className="whitespace-nowrap text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium text-foreground">{children}</dd>
    </div>
  );
}

function SectionCard({
  section,
  years,
  monthName,
}: {
  section: ClubListSection;
  years: ListYears;
  monthName: string;
}) {
  const t = useTranslations("clubs.list");
  const texts = useStepTexts(years);
  const signals = section.signals;
  const name = sectionTypeName(section) ?? t("chip.sectionFallback");
  const chip = texts.section(section);
  if (!signals) return null;

  const next = signals.next_year_director;
  const director = signals.director;
  let nextText: string | null = null;
  if (years.nextYear && next.status !== "unavailable") {
    if (next.status === "none") nextText = t("sheet.nextNone", { year: years.nextYear });
    else if (next.status === "blocked") nextText = t("sheet.nextBlocked", { year: years.nextYear });
    else if (director && next.user_id === director.user_id) {
      nextText = t("sheet.nextContinues", { year: years.nextYear });
    } else {
      nextText = t("sheet.nextDesignated", {
        year: years.nextYear,
        name: next.name ? shortPersonName(next.name) : "",
      });
    }
  }

  const report = signals.report;
  const reportText = !report
    ? t("sheet.reportNone")
    : report.state === "delivered"
      ? t("sheet.reportSent")
      : report.state === "empty"
        ? t("sheet.reportEmpty")
        : report.state === "capture"
          ? t("sheet.reportCapture")
          : report.state === "closed_undelivered"
            ? t("sheet.reportClosed")
            : report.days_late != null
              ? t("sheet.reportLate", { days: report.days_late })
              : t("sheet.reportPending");

  return (
    <section
      aria-label={name}
      data-testid="club-sheet-section"
      className="space-y-3 rounded-xl border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <LogoMark src={resolveClubTypeLogoSrc({ name })} size={26} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm">{name}</p>
          <p className="text-muted-foreground text-xs tabular-nums">
            {t("sheet.membersCount", { count: signals.members })}
          </p>
        </div>
        {chip ? <StepBadge step={chip.step}>{chip.text}</StepBadge> : null}
      </div>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5">
        <Line label={t("sheet.director")}>
          {director ? (
            shortPersonName(director.name)
          ) : (
            <span className="text-muted-foreground">{t("sheet.vacant")}</span>
          )}
          {nextText ? <span className="font-normal text-muted-foreground"> · {nextText}</span> : null}
        </Line>
        <Line label={t("sheet.toEnroll")}>
          <span className="tabular-nums">
            {signals.to_enroll > 0
              ? t("sheet.toEnrollValue", { count: signals.to_enroll, total: signals.members })
              : t("sheet.toEnrollNone")}
          </span>
        </Line>
        {years.reportMonth ? (
          <Line label={t("sheet.report", { month: monthName })}>{reportText}</Line>
        ) : null}
      </dl>
    </section>
  );
}

/**
 * The club sheet: one card per active section, previous/next over the rows of
 * the page (j / k) and one direct action that goes to the club detail at the
 * section that needs it. It never opens designate or enroll dialogs here.
 */
export function ClubSheet({
  club,
  order,
  years,
  canAct,
  coordinatorView,
  onSelect,
  onClose,
}: {
  /** The open club, or `null` when the sheet is closed. */
  club: ClubListItem | null;
  /** Ids of the rows the sheet walks, in the order the list shows them. */
  order: readonly number[];
  years: ListYears;
  /** Read-only roles get no direct action. */
  canAct: boolean;
  coordinatorView: boolean;
  onSelect: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("clubs.list");
  const texts = useStepTexts(years);
  const monthName = useReportMonthName(years.reportMonth) ?? "";
  const id = club ? getClubListId(club) : null;
  const index = id === null ? -1 : order.indexOf(id);
  const hasPrev = index > 0;
  const hasNext = index >= 0 && index < order.length - 1;
  const prev = () => hasPrev && onSelect(order[index - 1]);
  const next = () => hasNext && onSelect(order[index + 1]);

  useEffect(() => {
    if (!club) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || typingIn(event.target)) return;
      if (event.key === "j" && hasNext) {
        event.preventDefault();
        onSelect(order[index + 1]);
      } else if (event.key === "k" && hasPrev) {
        event.preventDefault();
        onSelect(order[index - 1]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [club, hasNext, hasPrev, index, onSelect, order]);

  const active = club ? activeSections(club) : [];
  const inactive = club ? (club.club_sections ?? []).filter((s) => !isSectionActive(s)) : [];
  const step = club && club.active !== false && active.length > 0 ? clubNextStep(club, "all") : null;
  const sectionId = step?.section?.club_section_id;

  let action: string | null = null;
  if (step && step.step !== "ready" && sectionId !== undefined && canAct) {
    if (step.step === "vacancies") {
      const first = step.section?.signals?.vacancies[0];
      const post =
        first === "deputy_director" || first === "secretary" || first === "treasurer"
          ? t(`sheet.actions.${first}`)
          : t("sheet.actions.post");
      action = t("sheet.actions.vacancies", { post });
    } else if (step.step === "to_enroll") {
      action = t("sheet.actions.to_enroll", { count: step.amount });
    } else if (step.step === "no_director_next_year") {
      action = t("sheet.actions.no_director_next_year", { year: years.nextYear ?? "" });
    } else if (step.step === "no_director") {
      action = t("sheet.actions.no_director");
    }
  }

  const detailHref = id === null ? null : `/dashboard/clubs/${id}`;
  const slotSections = club
    ? (club.club_sections ?? []).flatMap((section) => {
        const name = sectionTypeName(section);
        return name ? [{ club_type_name: name, active: isSectionActive(section) }] : [];
      })
    : [];

  return (
    <Sheet open={club !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side="right"
        className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="border-b p-5 pr-14">
          <SheetTitle className="font-semibold text-base tracking-tight">{club?.name ?? ""}</SheetTitle>
          <SheetDescription>{club ? clubLocationLine(club) : ""}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          {club ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ClubSectionsLogos sections={slotSections} size={28} fixedSlots={false} />
                {club.active === false ? (
                  <StepBadge step="inactive">{t("chip.inactive")}</StepBadge>
                ) : step ? (
                  <StepBadge step={step.step}>{texts.club(step)}</StepBadge>
                ) : (
                  <StepBadge step="inactive">{t("chip.noSections")}</StepBadge>
                )}
              </div>

              {active.length > 0 ? (
                active.map((section, i) => (
                  <SectionCard
                    key={section.club_section_id ?? `section-${i}`}
                    section={section}
                    years={years}
                    monthName={monthName}
                  />
                ))
              ) : (
                <div className="rounded-xl border border-dashed p-4 text-sm">
                  <p className="font-medium">{t("sheet.noActiveTitle")}</p>
                  <p className="text-muted-foreground">{t("sheet.noActiveText")}</p>
                </div>
              )}

              {inactive.length > 0 ? (
                <p className="text-muted-foreground text-sm">
                  {t("sheet.inactiveSections", {
                    names: inactive
                      .map((section) => sectionTypeName(section) ?? t("chip.sectionFallback"))
                      .join(" · "),
                  })}
                </p>
              ) : null}
              {coordinatorView ? (
                <p className="text-muted-foreground text-sm">{t("sheet.coordinatorNote")}</p>
              ) : null}
            </>
          ) : null}
        </div>

        <SheetFooter className="flex-row flex-wrap items-center justify-between gap-3 border-t px-5 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("sheet.previous")}
              title={t("sheet.previous")}
              disabled={!hasPrev}
              onClick={prev}
              className="max-sm:size-10"
            >
              <ChevronUp aria-hidden />
            </Button>
            <span className="min-w-12 text-center text-muted-foreground text-sm tabular-nums" aria-live="polite">
              {index >= 0 ? t("sheet.position", { index: index + 1, total: order.length }) : ""}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("sheet.next")}
              title={t("sheet.next")}
              disabled={!hasNext}
              onClick={next}
              className="max-sm:size-10"
            >
              <ChevronDown aria-hidden />
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            {action && detailHref && sectionId !== undefined ? (
              <Button asChild>
                <Link href={`${detailHref}?tab=sections&section=${sectionId}`}>{action}</Link>
              </Button>
            ) : null}
            {detailHref ? (
              <Button asChild variant="outline">
                <Link href={detailHref}>{t("sheet.open")}</Link>
              </Button>
            ) : null}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
