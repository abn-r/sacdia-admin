"use client";

import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { periodLabel, shortDate } from "@/lib/activities/format";
import { periodOf } from "@/lib/activities/period";
import { deleteActivity } from "@/lib/api/activities";
import type { Activity } from "@/lib/api/activities";
import { formatCalendarDate } from "@/lib/format-locale";

interface DeleteActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity: Activity | null;
  onSuccess: () => void;
  /** Opens the series sheet («Cancelar las futuras»); shown for a series session when given. */
  onOpenSeries?: (activity: Activity) => void;
  today?: string;
}

/** People in the activity's list: the ids, else the sections' figures. */
function rollSize(activity: Activity): number {
  if (Array.isArray(activity.attendees)) return activity.attendees.length;
  return (activity.section_attendance ?? []).reduce((sum, entry) => sum + (entry.present ?? 0), 0);
}

/**
 * Delete one activity (mockup `del`): it leaves the app and its period's
 * report and loses its roll. A series session removes only that session; the
 * rest of the series is handled from the series sheet. Gated by `delete`.
 */
export function DeleteActivityDialog({
  open,
  onOpenChange,
  activity,
  onSuccess,
  onOpenSeries,
  today,
}: DeleteActivityDialogProps) {
  const t = useTranslations("people.activities.delete");
  const tScreen = useTranslations("people.activities.screen");
  const locale = useLocale();

  const inSeries = Boolean(activity?.activity_series_id || activity?.series);
  const date = activity?.activity_date ?? "";
  const quarter = date ? periodLabel(periodOf("trimestre", date), locale, tScreen) : "";
  const people = activity ? rollSize(activity) : 0;
  const futureLeft = Boolean(activity?.series?.until_date && today && activity.series.until_date >= today);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tone="destructive"
      title={inSeries ? t("titleSession", { date: formatCalendarDate(date, locale, "long") }) : t("title", { name: activity?.name ?? "" })}
      description={
        <>
          <span className="block">
            {t("body", { quarter: quarter ? quarter.charAt(0).toLocaleLowerCase() + quarter.slice(1) : "" })}
            {people > 0 ? ` ${t("bodyRoll", { count: people })}` : ""}
          </span>
          {inSeries ? <span className="mt-2 block">{t("bodySeries", { name: activity?.name ?? "" })}</span> : null}
        </>
      }
      summary={
        inSeries && onOpenSeries && futureLeft && activity ? (
          <button
            type="button"
            className="text-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onClick={() => {
              onOpenChange(false);
              onOpenSeries(activity);
            }}
          >
            {t("cancelFuture")}
          </button>
        ) : undefined
      }
      confirmLabel={inSeries ? t("confirmSession") : t("confirm")}
      onConfirm={async () => {
        if (!activity) return;
        try {
          await deleteActivity(activity.activity_id);
        } catch (error: unknown) {
          throw new Error(error instanceof Error && error.message ? error.message : t("error"));
        }
        toast.success(inSeries ? t("deletedSession", { date: shortDate(date, locale) }) : t("deleted"));
        onSuccess();
      }}
    />
  );
}
