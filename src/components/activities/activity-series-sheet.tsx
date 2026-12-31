"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ActivityStateBadge } from "@/components/activities/activity-row-parts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { activityDetailPath, addDaysKey, normalizeActivities, parseSeriesSessions } from "@/lib/activities/helpers";
import { describeSeriesDates, expandSeriesDates, type SeriesRule } from "@/lib/activities/series-dates";
import { formatDateLabel, formatDayLabel } from "@/lib/activities/view";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  cancelFutureActivitySeries,
  extendActivitySeries,
  getActivitySeries,
  getCurrentEcclesiasticalYearFromClient,
  listActivitiesFromClient,
  type Activity,
  type ActivitySeriesSummary,
} from "@/lib/api/activities";
import { cn } from "@/lib/utils";

type WeekdayKey = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const seriesKey = (seriesId: number) => ["activities", "series", seriesId] as const;

/** «Cada miércoles» / «Cada 3 días», in the panel language. */
export function useSeriesRule() {
  const t = useTranslations("people.activities.series");
  const tOld = useTranslations("activities.series");
  const locale = useLocale();
  return (series: { kind: string; weekdays?: number[]; interval_days?: number | null }): string => {
    if (series.kind === "weekly" && series.weekdays?.[0]) {
      const weekday = tOld(`weekdays.${series.weekdays[0] as WeekdayKey}`).toLocaleLowerCase(locale);
      return t("ruleWeekly", { weekday });
    }
    if (series.kind === "interval" && series.interval_days) return t("ruleInterval", { days: series.interval_days });
    return tOld("badge");
  };
}

function ruleOf(series: ActivitySeriesSummary): SeriesRule | null {
  if (series.kind === "weekly" && series.weekdays?.[0]) return { kind: "weekly", weekday: series.weekdays[0] };
  if (series.kind === "interval" && series.interval_days) return { kind: "interval", intervalDays: series.interval_days };
  return null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * The series of a session (mockup `seriesSheet`): its rule, every active
 * session with its state, «Agregar más sesiones» (`create`) and «Cancelar las
 * futuras» (`delete`). Read-only roles see the same sheet without the actions.
 */
export function ActivitySeriesSheet({
  activity,
  clubId,
  sectionName,
  canCreate,
  canDelete,
  today,
  onOpenChange,
  onChanged,
}: {
  /** The session the sheet was opened from; null closes it. */
  activity: Activity | null;
  clubId: number;
  /** «Con todo el club» or the section of the series. */
  sectionName: string;
  canCreate: boolean;
  canDelete: boolean;
  today: string;
  onOpenChange: (open: boolean) => void;
  /** Sessions were added or cancelled: reload what is on screen. */
  onChanged: (change: { cancelledCurrent: boolean }) => void;
}) {
  const t = useTranslations("people.activities.seriesSheet");
  const locale = useLocale();
  const ruleText = useSeriesRule();
  const queryClient = useQueryClient();
  const inputId = useId();
  const seriesId = activity?.activity_series_id ?? activity?.series?.activity_series_id ?? null;
  const [extending, setExtending] = useState(false);
  const [until, setUntil] = useState("");
  const [confirming, setConfirming] = useState(false);

  const series = useQuery({
    queryKey: seriesKey(seriesId ?? 0),
    queryFn: () => getActivitySeries(seriesId as number),
    enabled: seriesId !== null,
    staleTime: 0,
    retry: false,
  });
  const data = series.data;
  // The states of the sessions (roll taken or not) come from the list; best effort.
  const states = useQuery({
    queryKey: ["activities", "series-states", seriesId ?? 0, data?.first_date ?? "", data?.until_date ?? ""],
    queryFn: async () =>
      normalizeActivities(
        await listActivitiesFromClient(clubId, {
          seriesId: seriesId as number,
          active: true,
          from: data?.first_date,
          to: data?.until_date,
          include: "section_attendance",
          limit: 100,
        }),
      ),
    enabled: seriesId !== null && Boolean(data?.first_date && data?.until_date),
    staleTime: 0,
    retry: false,
  });
  const year = useQuery({
    queryKey: ["catalogs", "ecclesiastical-years", "current"],
    queryFn: getCurrentEcclesiasticalYearFromClient,
    enabled: canCreate && seriesId !== null,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const sessions = parseSeriesSessions(data?.sessions).filter((session) => session.active);
  const upcoming = sessions.filter((session) => session.activity_date >= today);
  const byId = new Map((states.data ?? []).map((row) => [row.activity_id, row]));
  const nextStart = data?.until_date ? addDaysKey(data.until_date, 1) : "";
  const yearEnd = year.data?.end_date ?? "";
  const canExtend = canCreate && Boolean(nextStart && yearEnd && nextStart <= yearEnd);
  const rule = data ? ruleOf(data) : null;

  const refresh = (cancelledCurrent = false) => {
    void queryClient.invalidateQueries({ queryKey: ["activities"] });
    onChanged({ cancelledCurrent });
  };

  const newDates = rule && until && nextStart ? expandSeriesDates({ start: nextStart, until, rule }) : [];
  const extendError = !until
    ? null
    : yearEnd && until > yearEnd
      ? t("extendTooLate", { date: formatDateLabel(yearEnd.slice(0, 10), locale) })
      : newDates.length === 0
        ? t("extendNone")
        : null;
  const extend = useMutation({
    mutationFn: () => extendActivitySeries(seriesId as number, until),
    onSuccess: (result) => {
      toast.success(t("extended", { count: result.created_count ?? newDates.length }));
      setExtending(false);
      refresh();
    },
    onError: (error: unknown) => toast.error(error instanceof Error && error.message ? error.message : t("extendError")),
  });

  const startExtend = () => {
    setUntil(yearEnd);
    setExtending(true);
  };
  const close = (open: boolean) => {
    if (!open) {
      setExtending(false);
      setConfirming(false);
    }
    onOpenChange(open);
  };

  let body: React.ReactNode;
  if (series.isPending) {
    body = (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
    );
  } else if (series.isError || !data) {
    const { kind, detail } = errorStateFromError(series.error);
    body = <ErrorState variant="inline" kind={kind} detail={detail} description={t("loadError")} onRetry={() => void series.refetch()} />;
  } else {
    body = (
      <>
        <dl className="divide-y rounded-lg border bg-card">
          <Row label={t("rule")}>
            {ruleText(data)}
            {data.activity_time ? `, ${data.activity_time}` : ""}
          </Row>
          <Row label={t("until")}>{formatDateLabel(data.until_date.slice(0, 10), locale)}</Row>
          <Row label={t("sessions")}>{t("sessionsCount", { count: sessions.length, upcoming: upcoming.length })}</Row>
        </dl>
        <p className="text-sm text-muted-foreground">{t("independent")}</p>
        {extending ? (
          <div className="space-y-2 rounded-lg border p-4">
            <Label htmlFor={inputId}>{t("extendUntil")}</Label>
            <Input
              id={inputId}
              type="date"
              value={until}
              min={nextStart}
              max={yearEnd || undefined}
              onChange={(event) => setUntil(event.target.value)}
              aria-invalid={extendError !== null}
              aria-describedby={`${inputId}-sum`}
              autoFocus
            />
            <p id={`${inputId}-sum`} role="status" className={cn("text-sm", extendError ? "text-destructive" : "text-muted-foreground")}>
              {extendError ??
                (newDates.length ? t("extendSummary", { count: newDates.length, dates: describeSeriesDates(newDates, locale) }) : "")}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => extend.mutate()}
                disabled={!until || extendError !== null}
                loading={extend.isPending}
              >
                <Plus aria-hidden />
                {t("extendAdd")}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setExtending(false)}>
                {t("extendCancel")}
              </Button>
            </div>
          </div>
        ) : null}
        <h3 className="pt-1 text-sm font-semibold">{t("sessionsTitle")}</h3>
        <ul className="divide-y rounded-lg border bg-card">
          {sessions.map((session) => {
            const current = session.activity_id === activity?.activity_id;
            const row = byId.get(session.activity_id);
            return (
              <li key={session.activity_id}>
                <Link
                  href={activityDetailPath(session.activity_id)}
                  onClick={() => close(false)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 text-sm outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    current && "bg-primary-soft",
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="font-semibold tabular-nums">{formatDayLabel(session.activity_date, locale)}</b>
                    <small className="text-xs text-muted-foreground">
                      {[session.activity_time, current ? t("thisSession") : null].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                  {row ? <ActivityStateBadge activity={row} today={today} /> : null}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <>
      <Sheet open={activity !== null} onOpenChange={close}>
        <SheetContent className="data-[side=right]:w-full gap-0 data-[side=right]:sm:max-w-lg">
          <SheetHeader className="pr-12">
            <SheetTitle>{data?.name ?? activity?.name ?? ""}</SheetTitle>
            <SheetDescription>{t("sub", { where: sectionName })}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6">{body}</div>
          <SheetFooter className="flex-row flex-wrap items-center justify-end">
            {upcoming.length && canDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="mr-auto text-destructive hover:text-destructive"
                onClick={() => setConfirming(true)}
              >
                <Trash2 aria-hidden />
                {t("cancelFuture")}
              </Button>
            ) : null}
            {canExtend && !extending && data ? (
              <Button type="button" variant="outline" onClick={startExtend}>
                <CalendarPlus aria-hidden />
                {t("extend")}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => close(false)}>
              {t("close")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="destructive"
        title={t("cancelTitle", { count: upcoming.length })}
        description={
          <>
            <span className="block">
              {t("cancelText", {
                count: upcoming.length,
                dates: describeSeriesDates(
                  upcoming.map((session) => session.activity_date),
                  locale,
                ),
              })}
            </span>
            <span className="mt-2 block">{t("cancelKeep")}</span>
          </>
        }
        confirmLabel={t("cancelFuture")}
        cancelLabel={t("cancelNo")}
        onConfirm={async () => {
          const result = await cancelFutureActivitySeries(seriesId as number);
          toast.success(t("cancelled", { count: result.canceled_count ?? upcoming.length }));
          const cancelledCurrent = upcoming.some((session) => session.activity_id === activity?.activity_id);
          refresh(cancelledCurrent);
        }}
      />
    </>
  );
}
