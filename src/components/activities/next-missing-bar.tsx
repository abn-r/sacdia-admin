"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { missingQueue, savedFigure } from "@/lib/activities/roll";
import { formatDayLabel } from "@/lib/activities/view";
import type { Activity } from "@/lib/api/activities";

/**
 * «Lista guardada» bar after a roll is saved (mockup `showNext`): what was
 * saved, how many past activities still lack a roll in the scope, and a
 * shortcut to the next one. It replaces the success toast. The figures come
 * from the refreshed rows; until they land the line shows the name only.
 */
export function NextMissingBar({
  saved,
  rows,
  today,
  where,
  onNext,
  onDismiss,
}: {
  /** The activity whose roll was just saved. */
  saved: Activity;
  /** Rows of the scope (period + section tab) as the server returns them now. */
  rows: Activity[];
  today: string;
  /** «en el trimestre», «en el trimestre en Conquistadores»… */
  where: string;
  onNext: (next: Activity) => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("people.activities.nextBar");
  const locale = useLocale();
  const goRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fresh = rows.find((row) => row.activity_id === saved.activity_id) ?? saved;
  const figure = savedFigure(fresh);
  const { remaining, next } = missingQueue(rows, saved.activity_id, today);

  // Land on the next step once the sheet has returned focus.
  useEffect(() => {
    const timer = window.setTimeout(
      () => (goRef.current ?? closeRef.current)?.focus({ preventScroll: true }),
      60,
    );
    return () => window.clearTimeout(timer);
  }, [saved.activity_id]);

  return (
    <div
      role="region"
      aria-label={t("label")}
      onKeyDown={(event) => {
        if (event.key === "Escape") onDismiss();
      }}
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-[660px] flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-popover py-2.5 pr-2.5 pl-3.5 text-popover-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 sm:flex-nowrap md:bottom-5"
    >
      <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
      <div className="flex min-w-0 flex-1 basis-[calc(100%-80px)] flex-col leading-tight sm:basis-auto" role="status">
        <b className="truncate font-semibold">
          {figure
            ? t("savedWith", { name: fresh.name, present: figure.present, expected: figure.expected })
            : t("saved", { name: fresh.name })}
        </b>
        <small className="text-xs text-muted-foreground">
          {remaining.length ? t("remaining", { count: remaining.length, where }) : t("noneLeft", { where })}
        </small>
      </div>
      <Button
        ref={closeRef}
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("dismiss")}
        onClick={onDismiss}
        className="sm:order-last"
      >
        <X aria-hidden />
      </Button>
      {next ? (
        <Button
          type="button"
          className="order-last h-auto min-h-10 flex-1 justify-between py-1 text-left sm:order-none sm:flex-none"
          onClick={() => onNext(next)}
          ref={goRef}
        >
          <span className="flex min-w-0 flex-col leading-4">
            <span>{t("next")}</span>
            <small className="max-w-[210px] truncate text-xs font-normal">
              {t("nextSub", { name: next.name, day: formatDayLabel(next.activity_date ?? today, locale) })}
            </small>
          </span>
          <ArrowRight aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
