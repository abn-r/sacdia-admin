"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { localeToBcp47 } from "@/lib/format-locale";
import { formatCronDuration, uptimeParts } from "@/lib/system/cron-format";
import { getCronJobKey } from "@/lib/system/cron-jobs";
import type { ScheduleWords } from "@/lib/system/cron-schedule";
import { describeAlert } from "@/lib/system/system-model";
import { getJobNameKey, getQueueKey } from "@/lib/system/system-queues";
import type { CronAlert } from "@/lib/api/analytics";
import {
  capitalizeFirst,
  dayDistance,
  formatClock,
  formatRelative,
  formatWhen,
} from "@/lib/system/system-time";

const NowContext = createContext<string | null>(null);

/** Gives every block of the screen the same «now» (from the server), so SSR and the browser agree. */
export function SystemNowProvider({ now, children }: { now: string; children: ReactNode }) {
  return <NowContext.Provider value={now}>{children}</NowContext.Provider>;
}

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Words of the Sistema screen: labels, dates and sentences for the active locale. */
export function useSystemText() {
  const t = useTranslations("admin.system");
  const locale = useLocale();
  const format = useFormatter();
  const nowIso = useContext(NowContext);
  const now = useMemo(() => (nowIso ? new Date(nowIso) : new Date()), [nowIso]);
  const bcp47 = localeToBcp47(locale);

  return useMemo(() => {
    const list = (items: string[]) =>
      new Intl.ListFormat(bcp47, { style: "long", type: "conjunction" }).format(items);

    const when = (iso: string | null | undefined, opts?: { time?: boolean }) =>
      formatWhen(iso, locale, now, opts);
    const clock = (iso: string | null | undefined) => {
      if (!iso) return "—";
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? "—" : formatClock(d, locale);
    };
    const whenCap = (iso: string | null | undefined) => capitalizeFirst(when(iso));

    const jobLabel = (name: string): string => {
      const key = getCronJobKey(name);
      return key ? t(`cronJob.${key}.label`) : name;
    };

    const scheduleText = (words: ScheduleWords | null): string => {
      if (!words) return "";
      switch (words.kind) {
        case "everyMinutes":
          return t("schedule.everyMinutes", { minutes: words.minutes });
        case "everyHour":
          return t("schedule.everyHour");
        case "everyHours":
          return t("schedule.everyHours", { hours: words.hours });
        case "daily":
          return t("schedule.daily", { time: words.time });
        case "weekly":
          return t("schedule.weekly", {
            days: list(words.days.map((d) => t(`schedule.weekdays.${d as Weekday}`))),
            time: words.time,
          });
        case "monthly": {
          const first = words.days[0];
          const last = words.days[words.days.length - 1];
          const consecutive =
            words.days.length >= 3 && first !== undefined && last !== undefined && last - first === words.days.length - 1;
          const days =
            consecutive && first !== undefined && last !== undefined
              ? t("schedule.range", { from: first, to: last })
              : list(words.days.map(String));
          return t("schedule.monthly", { count: words.days.length, days, time: words.time });
        }
        case "yearly": {
          const date = new Intl.DateTimeFormat(bcp47, {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(new Date(Date.UTC(2026, words.month - 1, words.day)));
          return t("schedule.yearly", { date, time: words.time });
        }
        default:
          return t("schedule.custom");
      }
    };

    const queueKey = (queue: string) => getQueueKey(queue);
    const queueLabel = (queue: string): string => {
      const key = getQueueKey(queue);
      return key ? t(`queues.${key}.label`) : queue;
    };
    const queueWhat = (queue: string): string => {
      const key = getQueueKey(queue);
      return key ? t(`queues.${key}.what`) : "";
    };
    const queueKeep = (queue: string): string => {
      const key = getQueueKey(queue);
      return key ? t(`queues.${key}.keep`) : "";
    };
    const jobName = (name: string): string => {
      const key = getJobNameKey(name);
      return key ? t(`jobNames.${key}`) : name;
    };

    const duration = (ms: number | null | undefined) =>
      formatCronDuration(ms, (v, o) => new Intl.NumberFormat(bcp47, o).format(v));

    /** The condition of an alert as one Spanish sentence (the backend's English text is never shown). */
    const alertSentence = (alert: Pick<CronAlert, "condition" | "details">): string => {
      const words = describeAlert(alert);
      switch (words.condition) {
        case "consecutive_failures":
          return words.count === null
            ? t("attention.alertConsecutiveDetailNoCount")
            : t("attention.alertConsecutiveDetail", { count: words.count });
        case "duration":
          return words.tookMs === null || words.limitMs === null
            ? t("attention.alertDurationDetailNoCount")
            : t("attention.alertDurationDetail", { took: duration(words.tookMs), limit: duration(words.limitMs) });
        case "failure_rate":
          return words.failed === null || words.total === null
            ? t("attention.alertRateDetailNoCount")
            : t("attention.alertRateDetail", { failed: words.failed, total: words.total });
        default:
          return t("attention.alertUnknownDetail");
      }
    };

    /** «3 avisos desde el 5 may»: how many alerts a group holds and since when. */
    const alertCount = (count: number, firstIso: string): string => {
      const first = new Date(firstIso);
      const recent = !Number.isNaN(first.getTime()) && Math.abs(dayDistance(first, now)) <= 1;
      return t("attention.alertCount", { count, first: when(firstIso, { time: false }), recent: String(recent) });
    };

    const uptime = (seconds: number): string => {
      const p = uptimeParts(seconds);
      if (p.days > 0) return t("health.uptimeDays", { days: p.days, hours: p.hours });
      if (p.hours > 0) return t("health.uptimeHours", { hours: p.hours, minutes: p.minutes });
      return t("health.uptimeMinutes", { minutes: Math.max(1, p.minutes) });
    };

    return {
      t,
      locale,
      now,
      bcp47,
      bold,
      list,
      when,
      whenCap,
      clock,
      relative: (iso: string | null | undefined) => formatRelative(iso, locale, now),
      jobLabel,
      scheduleText,
      queueKey,
      queueLabel,
      queueWhat,
      queueKeep,
      jobName,
      duration,
      alertSentence,
      alertCount,
      uptime,
      // The same formatter as the ICU «#» of the messages (locale «es», not «es-MX»).
      number: (n: number) => format.number(n),
    };
  }, [t, locale, now, bcp47, format]);
}

export type SystemText = ReturnType<typeof useSystemText>;
