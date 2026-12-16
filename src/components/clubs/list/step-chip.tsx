"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Power,
  UserPlus,
  Users,
  UserX,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { ClubSignalKey, ClubStep } from "@/lib/api/clubs";
import type { ClubListItem, ClubListSection } from "@/lib/clubs/fetch-list";
import {
  activeSections,
  clubNextStep,
  sectionStep,
  type ClubNextStep,
} from "@/lib/clubs/list-rows";
import { cn } from "@/lib/utils";

/** Labels the signals share: the years and the month of the report, from the API. */
export type ListYears = {
  currentYear: string | null;
  nextYear: string | null;
  reportMonth: { year: number; month: number } | null;
};

type Tone = "soft-destructive" | "soft-warning" | "soft-info" | "soft-success" | "secondary";

const STEP_STYLE: Record<ClubStep, { icon: LucideIcon; tone: Tone }> = {
  no_director: { icon: UserX, tone: "soft-destructive" },
  no_director_next_year: { icon: UserPlus, tone: "soft-warning" },
  to_enroll: { icon: Users, tone: "soft-info" },
  vacancies: { icon: AlertCircle, tone: "soft-warning" },
  late_report: { icon: Clock, tone: "soft-warning" },
  ready: { icon: CheckCircle2, tone: "soft-success" },
};

/** A tinted chip with its icon: the colour never carries the meaning alone. */
export function StepBadge({
  step,
  children,
  className,
}: {
  step: ClubStep | "inactive";
  children: React.ReactNode;
  className?: string;
}) {
  const style = step === "inactive" ? { icon: Power, tone: "secondary" as const } : STEP_STYLE[step];
  const Icon = style.icon;
  return (
    <Badge
      variant={style.tone}
      data-step={step}
      className={cn(
        "h-auto min-h-5 max-w-full rounded-md py-0.5 text-start whitespace-normal [&>svg]:shrink-0",
        className,
      )}
    >
      <Icon aria-hidden />
      <span>{children}</span>
    </Badge>
  );
}

/** Name of the month of the report, in the viewer's language. */
export function useReportMonthName(reportMonth: ListYears["reportMonth"]): string | null {
  const format = useFormatter();
  if (!reportMonth) return null;
  return format.dateTime(new Date(Date.UTC(reportMonth.year, reportMonth.month - 1, 1)), {
    month: "long",
    timeZone: "UTC",
  });
}

/** Chip texts of the list (club rows) and of the sheet (section cards). */
export function useStepTexts(years: ListYears) {
  const t = useTranslations("clubs.list");
  const month = useReportMonthName(years.reportMonth) ?? "";

  /** «Conquistadores con 4 por inscribir en 2026», for a club row. */
  function club(next: ClubNextStep): string {
    const type = next.typeName ?? t("chip.sectionFallback");
    switch (next.step) {
      case "no_director":
        return t("chip.no_director", { type });
      case "no_director_next_year":
        return t("chip.no_director_next_year", { type, year: years.nextYear ?? "" });
      case "to_enroll":
        return years.currentYear
          ? t("chip.to_enroll", { type, count: next.amount, year: years.currentYear })
          : t("chip.to_enroll_noyear", { type, count: next.amount });
      case "vacancies":
        return t("chip.vacancies", { type, count: next.amount });
      case "late_report":
        return next.section?.signals?.report?.days_late != null
          ? t("chip.late_report", { type, month, days: next.section.signals.report.days_late })
          : t("chip.late_report_nodays", { type, month });
      case "ready":
        return t("chip.ready");
    }
  }

  /** «6 por inscribir en 2026», for a section card (the card already names the section). */
  function section(item: ClubListSection): { step: ClubStep; text: string } | null {
    const step = sectionStep(item);
    if (!step) return null;
    const signals = item.signals;
    switch (step) {
      case "no_director":
        return { step, text: t("sectionChip.no_director") };
      case "no_director_next_year":
        return { step, text: t("sectionChip.no_director_next_year", { year: years.nextYear ?? "" }) };
      case "to_enroll":
        return {
          step,
          text: years.currentYear
            ? t("sectionChip.to_enroll", { count: signals?.to_enroll ?? 0, year: years.currentYear })
            : t("sectionChip.to_enroll_noyear", { count: signals?.to_enroll ?? 0 }),
        };
      case "vacancies":
        return { step, text: t("sectionChip.vacancies", { count: signals?.vacancies.length ?? 0 }) };
      case "late_report":
        return {
          step,
          text:
            signals?.report?.days_late != null
              ? t("sectionChip.late_report", { days: signals.report.days_late })
              : t("sectionChip.late_report_nodays"),
        };
      case "ready":
        return { step, text: t("sectionChip.ready") };
    }
  }

  return { club, section };
}

/**
 * «Siguiente paso» of a row: the chip for the selected tab plus a muted
 * «y N más». An inactive club or one without active sections says so; nothing
 * here ever reads «Todo listo» for a club whose signals did not arrive.
 */
export function ClubStepCell({
  club,
  signal,
  years,
}: {
  club: ClubListItem;
  signal: ClubSignalKey;
  years: ListYears;
}) {
  const t = useTranslations("clubs.list");
  const texts = useStepTexts(years);

  if (club.active === false) return <StepBadge step="inactive">{t("chip.inactive")}</StepBadge>;
  if (activeSections(club).length === 0) {
    return <StepBadge step="inactive">{t("chip.noSections")}</StepBadge>;
  }
  const next = clubNextStep(club, signal);
  if (!next) return null;

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StepBadge step={next.step}>{texts.club(next)}</StepBadge>
      {next.more > 0 && (signal === "all" || signal === "needs_action") ? (
        <span className="text-muted-foreground text-sm">{t("chip.more", { count: next.more })}</span>
      ) : null}
    </span>
  );
}
