"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { CamporeePhaseChipButton, PHASE_VISUAL } from "@/components/camporees/camporee-phase-chip";
import type { CamporeePhase } from "@/lib/api/camporees";
import { CAMPOREE_PHASES, phaseIndex } from "@/lib/camporees/phase";
import { formatCalendarDate } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

/** Dates of the camporee as the API sends them (ISO strings, any may be missing). */
export type CamporeePhaseDates = {
  start: string;
  end: string;
  registrationOpensAt?: string | null;
  clubDeadline?: string | null;
  registrationClosedAt?: string | null;
};

export interface CamporeePhasesSheetProps {
  phase: CamporeePhase;
  dates: CamporeePhaseDates;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function addOneDay(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1));
  return d.toISOString().slice(0, 10);
}

/** All five phases; the current one is marked "Ahora" with aria-current="step". */
export function CamporeePhasesSheet({ phase, dates, open, onOpenChange }: CamporeePhasesSheetProps) {
  const t = useTranslations("camporees.phase");
  const locale = useLocale();
  const current = phaseIndex(phase);
  const fmt = (value: string | null | undefined) => (value ? formatCalendarDate(value, locale) : null);

  function whenOf(id: CamporeePhase): string | null {
    const opens = fmt(dates.registrationOpensAt);
    const deadline = fmt(dates.clubDeadline);
    switch (id) {
      case "preparation":
        return opens ? t("until", { date: opens }) : null;
      case "registration_open":
        if (opens && deadline) return t("range", { start: opens, end: deadline });
        if (deadline) return t("until", { date: deadline });
        return opens ? t("since", { date: opens }) : null;
      case "registration_closed": {
        const closed = fmt(dates.registrationClosedAt) ?? deadline;
        return closed ? t("since", { date: closed }) : null;
      }
      case "in_progress":
        return t("range", { start: fmt(dates.start) ?? "—", end: fmt(dates.end) ?? "—" });
      case "finished": {
        const next = fmt(addOneDay(dates.end));
        return next ? t("since", { date: next }) : null;
      }
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="gap-0 overflow-y-auto data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("sheetTitle")}</SheetTitle>
          <SheetDescription>{t("sheetDescription")}</SheetDescription>
        </SheetHeader>
        <ol className="space-y-1 px-4 pb-4">
          {CAMPOREE_PHASES.map((id, index) => {
            const { icon: Icon } = PHASE_VISUAL[id];
            const isCurrent = index === current;
            const when = whenOf(id);
            return (
              <li
                key={id}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex items-start gap-3 rounded-lg p-3",
                  isCurrent ? "bg-primary/10" : "bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md",
                    isCurrent ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {t(`label.${id}`)}
                    {isCurrent && (
                      <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-2xs font-medium text-primary">
                        {t("now")}
                      </span>
                    )}
                  </p>
                  <p className="text-[13px] text-muted-foreground">{t(`help.${id}`)}</p>
                  {when && <p className="text-xs tabular-nums text-muted-foreground">{when}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="px-4 pb-6 text-xs text-muted-foreground">{t("footnote")}</p>
      </SheetContent>
    </Sheet>
  );
}

/** Detail-header chip that opens the phases sheet. */
export function CamporeePhaseButton({
  phase,
  dates,
}: {
  phase: CamporeePhase;
  dates: CamporeePhaseDates;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <CamporeePhaseChipButton phase={phase} onClick={() => setOpen(true)} />
      <CamporeePhasesSheet phase={phase} dates={dates} open={open} onOpenChange={setOpen} />
    </>
  );
}
