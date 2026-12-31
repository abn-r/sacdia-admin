"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  resolveCronAlert,
  retryJob,
  runCronJob,
  type CronAlert,
  type FailedJob,
} from "@/lib/api/analytics";
import {
  DETACHED_REFRESH_DELAY_MS,
  getSystemActionErrorKey,
  isRunDetachedError,
} from "@/lib/system/system-errors";
import { failedJobKey } from "@/lib/system/system-model";
import { useSystemText } from "./system-text";

/**
 * The three writes of Sistema (retry a failed job, run a task now, mark an
 * alert as handled). Each one toasts the result in plain words, refreshes the
 * page data and reports whether it worked. The caller has already asked for
 * confirmation (AlertDialog) and checked the capability.
 */
export function useSystemActions() {
  const { t, queueLabel, jobName, jobLabel } = useSystemText();
  const router = useRouter();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());

  const track = useCallback((key: string, on: boolean) => {
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const retry = useCallback(
    async (job: FailedJob): Promise<boolean> => {
      if (job.job_id === null) return false;
      const key = `retry:${failedJobKey(job)}`;
      if (busy.has(key)) return false;
      track(key, true);
      try {
        await retryJob(job.queue, job.job_id);
        toast.success(
          t("sheet.retryResult.ok", { job: jobName(job.name), queue: queueLabel(job.queue) }),
        );
        router.refresh();
        return true;
      } catch (error) {
        toast.error(t(`sheet.retryError.${getSystemActionErrorKey(error)}`));
        return false;
      } finally {
        track(key, false);
      }
    },
    [busy, jobName, queueLabel, router, t, track],
  );

  const run = useCallback(
    async (name: string): Promise<boolean> => {
      const key = `run:${name}`;
      if (busy.has(key)) return false;
      track(key, true);
      const task = jobLabel(name);
      try {
        const result = await runCronJob(name);
        if (result.enqueued) {
          toast.info(t("sheet.runResult.enqueued", { task }));
        } else if (result.status === "completed") {
          toast.success(
            result.items_processed === null || result.items_processed === undefined
              ? t("sheet.runResult.completedNoCount", { task })
              : t("sheet.runResult.completed", { task, count: result.items_processed }),
          );
        } else if (result.status === "skipped") {
          toast.info(t("sheet.runResult.skipped", { task }));
        } else {
          toast.error(t("sheet.runResult.failed", { task }));
        }
        router.refresh();
        return true;
      } catch (error) {
        if (isRunDetachedError(error)) {
          // The request was cut but the run continues server-side: look again later.
          toast.info(t("sheet.runResult.detached"));
          setTimeout(() => router.refresh(), DETACHED_REFRESH_DELAY_MS);
          return true;
        }
        toast.error(t(`sheet.runError.${getSystemActionErrorKey(error)}`));
        return false;
      } finally {
        track(key, false);
      }
    },
    [busy, jobLabel, router, t, track],
  );

  const resolve = useCallback(
    async (alert: CronAlert): Promise<boolean> => {
      const key = `resolve:${alert.id}`;
      if (busy.has(key)) return false;
      track(key, true);
      try {
        await resolveCronAlert(alert.id);
        toast.success(t("resolve.ok", { task: jobLabel(alert.job_name) }));
        router.refresh();
        return true;
      } catch (error) {
        toast.error(t(`resolve.${getSystemActionErrorKey(error)}`));
        return false;
      } finally {
        track(key, false);
      }
    },
    [busy, jobLabel, router, t, track],
  );

  /** Marks every alert of a group as handled, one call each; stops at the first failure and says how many went through. */
  const resolveMany = useCallback(
    async (alerts: CronAlert[]): Promise<boolean> => {
      const first = alerts[0];
      if (!first) return false;
      const keys = alerts.map((a) => `resolve:${a.id}`);
      if (keys.some((k) => busy.has(k))) return false;
      for (const k of keys) track(k, true);
      let done = 0;
      try {
        for (const alert of alerts) {
          await resolveCronAlert(alert.id);
          done += 1;
        }
        toast.success(t("resolve.bulkOk", { task: jobLabel(first.job_name), count: done }));
        return true;
      } catch (error) {
        const reason = t(`resolve.${getSystemActionErrorKey(error)}`);
        toast.error(
          done > 0 ? `${t("resolve.bulkPartial", { done, total: alerts.length })} ${reason}` : reason,
        );
        return false;
      } finally {
        for (const k of keys) track(k, false);
        if (done > 0) router.refresh();
      }
    },
    [busy, jobLabel, router, t, track],
  );

  return {
    retry,
    run,
    resolve,
    resolveMany,
    isRetrying: (job: FailedJob) => busy.has(`retry:${failedJobKey(job)}`),
    isRunning: (name: string) => busy.has(`run:${name}`),
    isResolving: (alert: CronAlert) => busy.has(`resolve:${alert.id}`),
    isResolvingMany: (alerts: CronAlert[]) => alerts.some((a) => busy.has(`resolve:${a.id}`)),
  };
}

export type SystemActions = ReturnType<typeof useSystemActions>;
