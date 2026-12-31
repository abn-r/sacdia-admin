"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Lock,
  MinusCircle,
  Play,
  RefreshCw,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  getCronRunsHistory,
  type CronAlert,
  type CronHistoryItem,
  type FailedJob,
} from "@/lib/api/analytics";
import { useCanCapability } from "@/lib/auth/screen-catalog/use-screen-access";
import { previousMonthName } from "@/lib/system/cron-format";
import { MEMBER_OF_MONTH_JOB, cronJobHasNoRunLog, getCronJobKey } from "@/lib/system/cron-jobs";
import { isRunningRecently } from "@/lib/system/system-errors";
import { describeAlert, reasonKey, type TaskRow } from "@/lib/system/system-model";
import { RunResult } from "./history-section";
import { useSystemText } from "./system-text";
import type { SystemActions } from "./use-system-actions";

const SHEET_CLASS =
  "flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg";

function SheetFrame({
  open,
  onClose,
  context,
  title,
  sub,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  context: string;
  title: string;
  sub?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className={SHEET_CLASS}>
        <SheetHeader className="border-b px-6 py-5">
          <p className="text-muted-foreground text-xs">{context}</p>
          <SheetTitle className="pr-8 font-semibold text-lg tracking-tight">{title}</SheetTitle>
          <SheetDescription className={sub ? undefined : "sr-only"}>{sub ?? title}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <div className="border-t px-6 py-4">{footer}</div> : null}
      </SheetContent>
    </Sheet>
  );
}

type NowTone = "bad" | "warn" | "calm";

function NowLine({ tone = "calm", icon, children, small }: { tone?: NowTone; icon: ReactNode; children: ReactNode; small?: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 text-sm" data-tone={tone}>
      <span
        className={
          tone === "bad"
            ? "mt-0.5 text-destructive"
            : tone === "warn"
              ? "mt-0.5 text-warning"
              : "mt-0.5 text-muted-foreground"
        }
        aria-hidden
      >
        {icon}
      </span>
      <p className="min-w-0 flex-1 leading-5">
        {children}
        {small ? <small className="mt-0.5 block text-muted-foreground text-xs leading-[1.4]">{small}</small> : null}
      </p>
    </div>
  );
}

function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <h3 className="mb-2 flex items-baseline justify-between font-semibold text-muted-foreground text-xs">
      <span>{children}</span>
      {aside ? <span className="font-normal tabular-nums">{aside}</span> : null}
    </h3>
  );
}

function Facts({ rows }: { rows: ([string, ReactNode] | false | null | undefined | "")[] }) {
  return (
    <dl className="divide-y rounded-lg border text-sm">
      {rows.filter((r): r is [string, ReactNode] => Array.isArray(r)).map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 px-3 py-2">
          <dt className="shrink-0 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-right font-medium [&_small]:block [&_small]:font-normal [&_small]:text-muted-foreground [&_small]:text-xs">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function LockNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 text-muted-foreground text-xs leading-[1.4]" data-slot="lock-note">
      <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{text}</span>
    </p>
  );
}

function ErrorBox({ text }: { text: string }) {
  return <p className="break-words rounded-lg border bg-muted/40 px-3 py-2 font-mono text-[13px] leading-5">{text}</p>;
}

// ─── Retry confirmation (shared by the job sheet and the jobs sheet) ──────────

export function RetryDialog({
  job,
  onCancel,
  onConfirm,
  loading,
}: {
  job: FailedJob | null;
  onCancel: () => void;
  onConfirm: (job: FailedJob) => void;
  loading: boolean;
}) {
  const { t, jobName, queueLabel } = useSystemText();
  const warn =
    job?.queue === "emails"
      ? t("sheet.confirmRetry.warnEmails")
      : job?.queue === "notifications"
        ? t("sheet.confirmRetry.warnNotifications")
        : "";
  return (
    <AlertDialog open={job !== null} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{job ? t("sheet.confirmRetry.title", { job: jobName(job.name) }) : ""}</AlertDialogTitle>
          <AlertDialogDescription>{job ? t("sheet.confirmRetry.body", { queue: queueLabel(job.queue) }) : ""}</AlertDialogDescription>
          {job?.failed_reason ? (
            <p className="text-muted-foreground text-sm">
              {t("sheet.confirmRetry.stillFails", { reason: job.failed_reason.replace(/\.$/, "").toLowerCase() })}
            </p>
          ) : null}
          {warn ? (
            <p className="flex items-start gap-2 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>{warn}</span>
            </p>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>{t("sheet.confirmRetry.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            loading={loading}
            onClick={() => {
              if (job) onConfirm(job);
            }}
          >
            {t("sheet.confirmRetry.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ─── One failed job ───────────────────────────────────────────────────────────

export function JobSheet({
  job,
  sameReason,
  actions,
  onOpenJob,
  onClose,
}: {
  job: FailedJob | null;
  sameReason: FailedJob[];
  actions: SystemActions;
  onOpenJob: (job: FailedJob) => void;
  onClose: () => void;
}) {
  const { t, jobName, queueLabel, queueWhat, queueKeep, when } = useSystemText();
  const canRetry = useCanCapability("admin-system-jobs", "retry");
  const [confirming, setConfirming] = useState<FailedJob | null>(null);
  const shown = job;
  if (!shown) return null;
  const queue = queueLabel(shown.queue);
  const technical = <span className="block font-mono text-xs text-muted-foreground">{shown.name}</span>;
  return (
    <>
      <SheetFrame
        open
        onClose={onClose}
        context={t("sheet.job.context")}
        title={jobName(shown.name)}
        sub={t("sheet.job.sub", { queue, when: when(shown.timestamp) })}
        footer={
          canRetry ? (
            shown.job_id === null ? (
              <LockNote text={t("sheet.job.notRetryable")} />
            ) : (
              <div className="flex justify-end">
                <Button type="button" loading={actions.isRetrying(shown)} onClick={() => setConfirming(shown)}>
                  <RefreshCw aria-hidden />
                  {t("sheet.job.retry")}
                </Button>
              </div>
            )
          ) : (
            <LockNote text={t("sheet.lockRetry")} />
          )
        }
      >
        <NowLine
          tone="bad"
          icon={<AlertCircle className="size-4" />}
          small={t("sheet.job.nowHint", { keep: queueKeep(shown.queue) })}
        >
          {t.rich("sheet.job.now", {
            when: when(shown.timestamp),
            attempts: shown.attempts,
            b: (chunks) => <b className="font-semibold">{chunks}</b>,
          })}
        </NowLine>
        <div>
          <SectionLabel>{t("sheet.reason")}</SectionLabel>
          <ErrorBox text={shown.failed_reason ?? t("sheet.job.noReason")} />
        </div>
        <div>
          <SectionLabel>{t("sheet.facts")}</SectionLabel>
          <Facts
            rows={[
              [t("sheet.job.queue"), <>{queue}<small>{queueWhat(shown.queue)}</small></>],
              [t("sheet.job.job"), <>{jobName(shown.name)}{technical}</>],
              [t("sheet.job.attempts"), shown.attempts],
              [t("sheet.job.failedAt"), <span className="tabular-nums" key="at">{when(shown.timestamp)}</span>],
              shown.job_id !== null && [t("sheet.job.id"), <span className="font-mono text-xs" key="id">{String(shown.job_id)}</span>],
            ]}
          />
        </div>
        {sameReason.length > 0 && (
          <div>
            <SectionLabel aside={sameReason.length}>{t("sheet.job.sameReason")}</SectionLabel>
            <ul className="divide-y rounded-lg border text-sm">
              {sameReason.map((other) => (
                <li key={`${other.job_id}-${other.timestamp}`} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <b className="block font-medium">{jobName(other.name)}</b>
                    <span className="text-muted-foreground text-xs tabular-nums">{when(other.timestamp)}</span>
                  </span>
                  <Button type="button" variant="link" size="xs" onClick={() => onOpenJob(other)}>
                    {t("sheet.job.seeThatJob")}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <NowLine icon={<Info className="size-3.5" />}>
          <span className="text-muted-foreground text-xs">{t("sheet.job.privacy")}</span>
        </NowLine>
      </SheetFrame>
      <RetryDialog
        job={confirming}
        loading={confirming ? actions.isRetrying(confirming) : false}
        onCancel={() => setConfirming(null)}
        onConfirm={async (target) => {
          const ok = await actions.retry(target);
          setConfirming(null);
          if (ok) onClose();
        }}
      />
    </>
  );
}

// ─── Several failed jobs (one queue, or one queue + one reason) ───────────────

export function JobsSheet({
  title,
  sub,
  queue,
  jobs,
  queueFailedTotal,
  actions,
  onOpenJob,
  onClose,
}: {
  title: string;
  sub: string;
  queue: string;
  jobs: FailedJob[];
  /** Failed count the overview reports for the queue (may exceed the listed sample). */
  queueFailedTotal: number | null;
  actions: SystemActions;
  onOpenJob: (job: FailedJob) => void;
  onClose: () => void;
}) {
  const { t, jobName, queueLabel, queueWhat, queueKeep, when } = useSystemText();
  const canRetry = useCanCapability("admin-system-jobs", "retry");
  const [confirming, setConfirming] = useState<FailedJob | null>(null);
  const sameReason = jobs.length > 0 && jobs.every((j) => reasonKey(j.failed_reason) === reasonKey(jobs[0]?.failed_reason));
  const what = queueWhat(queue);
  return (
    <>
      <SheetFrame
        open
        onClose={onClose}
        context={t("sheet.jobs.context")}
        title={title}
        sub={sub}
        footer={canRetry ? undefined : <LockNote text={t("sheet.lockRetry")} />}
      >
        {sameReason && (
          <div>
            <SectionLabel>{t("sheet.reason")}</SectionLabel>
            <ErrorBox text={jobs[0]?.failed_reason ?? t("sheet.job.noReason")} />
          </div>
        )}
        <div>
          <SectionLabel aside={jobs.length}>{t("sheet.jobs.list")}</SectionLabel>
          {jobs.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("sheet.jobs.empty")}</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {jobs.map((job) => (
                <li key={`${job.job_id}-${job.timestamp}`} className="space-y-1 px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="font-medium">{jobName(job.name)}</b>
                    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">{when(job.timestamp)}</span>
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {sameReason ? t("sheet.jobs.attempts", { attempts: job.attempts }) : `${job.failed_reason ?? t("sheet.job.noReason")} · ${t("sheet.jobs.attempts", { attempts: job.attempts })}`}
                  </p>
                  <div className="flex gap-2 pt-0.5">
                    <Button type="button" variant="outline" size="xs" onClick={() => onOpenJob(job)}>
                      {t("sheet.jobs.view")}
                    </Button>
                    {canRetry && job.job_id !== null ? (
                      <Button type="button" size="xs" loading={actions.isRetrying(job)} onClick={() => setConfirming(job)}>
                        {t("sheet.jobs.retry")}
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {queueFailedTotal !== null && queueFailedTotal > jobs.length && (
            <p className="mt-2 text-muted-foreground text-xs">
              {t("sheet.jobs.partial", { shown: jobs.length, total: queueFailedTotal })}
            </p>
          )}
        </div>
        <NowLine icon={<Info className="size-3.5" />}>
          <span className="text-muted-foreground text-xs">
            {t("sheet.jobs.note", {
              queue: queueLabel(queue),
              what: what ? what.charAt(0).toLowerCase() + what.slice(1) : "",
              keep: queueKeep(queue),
            })}
          </span>
        </NowLine>
      </SheetFrame>
      <RetryDialog
        job={confirming}
        loading={confirming ? actions.isRetrying(confirming) : false}
        onCancel={() => setConfirming(null)}
        onConfirm={async (target) => {
          await actions.retry(target);
          setConfirming(null);
        }}
      />
    </>
  );
}

// ─── One scheduled task ───────────────────────────────────────────────────────

type Recent = { state: "loading" } | { state: "error" } | { state: "ready"; items: CronHistoryItem[]; total: number };

export function TaskSheet({
  row,
  alert,
  actions,
  onViewHistory,
  onClose,
}: {
  row: TaskRow | null;
  alert: CronAlert | null;
  actions: SystemActions;
  onViewHistory: (name: string) => void;
  onClose: () => void;
}) {
  const { t, locale, now, jobLabel, scheduleText, when, clock, relative, duration, number, alertSentence, bold } = useSystemText();
  const canRun = useCanCapability("admin-system-jobs", "run");
  const canResolve = useCanCapability("admin-system-jobs", "resolve_alert");
  const [confirming, setConfirming] = useState(false);
  const [recent, setRecent] = useState<Recent>({ state: "loading" });
  const name = row?.name ?? null;
  // The backend never writes run rows for these: nothing to fetch, nothing to list.
  const noRunLog = name ? cronJobHasNoRunLog(name) : false;

  useEffect(() => {
    if (!name || noRunLog) return;
    let cancelled = false;
    getCronRunsHistory({ job_name: name, limit: 8 })
      .then((page) => {
        if (!cancelled) setRecent({ state: "ready", items: page.items, total: page.total });
      })
      .catch(() => {
        if (!cancelled) setRecent({ state: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [name, noRunLog]);

  if (!row) return null;
  const key = getCronJobKey(row.name);
  const description = key
    ? t(`cronJob.${key}.description`)
    : (row.backendDescription ?? t("cronJob.generic"));
  const run = row.lastRun;
  const next = row.nextRunAt ? t("sheet.task.nextRun", { when: when(row.nextRunAt) }) : "";
  const running = isRunningRecently(run, now.getTime()) || actions.isRunning(row.name);

  let nowLine: ReactNode;
  if (!run) {
    nowLine = (
      <NowLine icon={<Clock className="size-4" />} small={next}>
        <b className="font-semibold">{row.noRunLog ? t("sheet.task.nowNoLog") : t("sheet.task.nowNever")}</b>
      </NowLine>
    );
  } else if (run.status === "running") {
    nowLine = (
      <NowLine
        icon={<Loader2 className="size-4 animate-spin" />}
        small={[row.queued ? t("sheet.task.nowRunningQueued") : "", next].filter(Boolean).join(" ")}
      >
        {t.rich("sheet.task.nowRunning", { time: clock(run.started_at), manual: String(run.trigger === "manual"), b: bold })}
      </NowLine>
    );
  } else if (run.status === "failed") {
    nowLine = (
      <NowLine
        tone="bad"
        icon={<AlertCircle className="size-4" />}
        small={[row.lastSuccessAt ? t("sheet.task.nowFailedLastOk", { when: when(row.lastSuccessAt) }) : "", next].filter(Boolean).join(" ")}
      >
        {t.rich("sheet.task.nowFailed", { when: when(run.started_at), streak: row.streak, b: bold })}
      </NowLine>
    );
  } else if (run.status === "skipped") {
    nowLine = (
      <NowLine icon={<MinusCircle className="size-4" />} small={next}>
        {t.rich("sheet.task.nowSkipped", { when: when(run.started_at), b: bold })} {run.error_message ?? ""}
      </NowLine>
    );
  } else {
    nowLine = (
      <NowLine icon={<CheckCircle2 className="size-4" />} small={next}>
        {run.items_processed
          ? t.rich("sheet.task.nowCompletedItems", { when: when(run.started_at), items: run.items_processed, b: bold })
          : t.rich("sheet.task.nowCompleted", { when: when(run.started_at), b: bold })}
      </NowLine>
    );
  }

  const subParts = [
    row.words ? scheduleText(row.words) : "",
    row.notifies ? t("sheet.task.notifies") : "",
    row.deletes ? t("sheet.task.deletes") : "",
  ].filter(Boolean);

  const warn = row.deletes
    ? { text: t("sheet.confirmRun.warnDeletes"), bad: true }
    : row.name === MEMBER_OF_MONTH_JOB
      ? { text: t("sheet.confirmRun.warnMemberOfMonth", { month: previousMonthName(now, locale) }), bad: false }
      : row.notifies
        ? { text: t("sheet.confirmRun.warnNotifies"), bad: false }
        : null;

  const alertWords = alert ? describeAlert(alert) : null;

  return (
    <>
      <SheetFrame
        open
        onClose={onClose}
        context={t("sheet.task.context")}
        title={jobLabel(row.name)}
        sub={subParts.join(" · ")}
        footer={
          canRun ? (
            row.runnable ? (
              <div className="flex items-center justify-between gap-3">
                {running ? (
                  <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    {t("sheet.task.running")}
                  </span>
                ) : (
                  <span />
                )}
                <Button type="button" disabled={running} onClick={() => setConfirming(true)}>
                  <Play aria-hidden />
                  {t("sheet.task.run")}
                </Button>
              </div>
            ) : undefined
          ) : (
            <LockNote text={t("sheet.lockRun")} />
          )
        }
      >
        {nowLine}

        {alert && alertWords && (
          <div className="flex items-start gap-2.5 rounded-lg border p-3 text-sm" data-slot="open-alert">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <p className="min-w-0 flex-1 leading-5">
              <b className="font-semibold">{t(`sheet.task.alertCond.${alertWords.condition}`)}</b>
              <small className="mt-0.5 block text-muted-foreground text-xs leading-[1.4]">
                {alertSentence(alert).replace(/\.$/, "")}. {t("attention.alertSent", { when: when(alert.alerted_at) })}
              </small>
            </p>
            {canResolve && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={actions.isResolving(alert)}
                onClick={() => void actions.resolve(alert)}
              >
                {t("attention.resolve")}
              </Button>
            )}
          </div>
        )}

        <div>
          <SectionLabel>{t("sheet.task.whatItDoes")}</SectionLabel>
          <p className="text-sm leading-5">{description}</p>
        </div>

        <div>
          <SectionLabel>{t("sheet.facts")}</SectionLabel>
          <Facts
            rows={[
              row.words && [
                t("sheet.task.when"),
                <>
                  {scheduleText(row.words)}
                  <small>{t("schedule.zone")}</small>
                </>,
              ],
              row.schedule && [
                t("sheet.task.expression"),
                <span className="font-mono text-xs" key="expr">
                  {row.schedule} · {row.timeZone ?? "UTC"}
                </span>,
              ],
              row.nextRunAt && [
                t("sheet.task.next"),
                <>
                  <span className="tabular-nums">{when(row.nextRunAt)}</span>
                  <small>{relative(row.nextRunAt)}</small>
                </>,
              ],
              [
                t("sheet.task.lastSuccess"),
                row.lastSuccessAt ? <span className="tabular-nums" key="ok">{when(row.lastSuccessAt)}</span> : <span className="font-normal text-muted-foreground" key="ok">{t("sheet.task.noneRecorded")}</span>,
              ],
              [
                t("sheet.task.lastFailure"),
                row.lastFailureAt ? <span className="text-destructive tabular-nums" key="bad">{when(row.lastFailureAt)}</span> : <span className="font-normal text-muted-foreground" key="bad">{t("sheet.task.noneThisWeek")}</span>,
              ],
              row.runs7d > 0 && [
                t("sheet.task.failures7d"),
                <span className="tabular-nums" key="f7">
                  {number(row.failures7d)} {t("tasks.ofTotal", { total: number(row.runs7d) })}
                </span>,
              ],
            ]}
          />
        </div>

        <div>
          <SectionLabel aside={!noRunLog && recent.state === "ready" ? (recent.total > recent.items.length ? `${recent.items.length} / ${number(recent.total)}` : recent.total || "") : undefined}>
            {t("sheet.task.recent")}
          </SectionLabel>
          {noRunLog && <p className="text-muted-foreground text-sm">{t("sheet.task.noLogNote")}</p>}
          {!noRunLog && recent.state === "loading" && (
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm" role="status">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              {t("sheet.task.recentLoading")}
            </p>
          )}
          {!noRunLog && recent.state === "error" && (
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm" role="alert">
              <AlertTriangle className="size-3.5" aria-hidden />
              {t("sheet.task.recentError")}
            </p>
          )}
          {!noRunLog && recent.state === "ready" && recent.items.length === 0 && (
            <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
              <Info className="size-3.5" aria-hidden />
              {t("sheet.task.recentEmpty")}
            </p>
          )}
          {!noRunLog && recent.state === "ready" && recent.items.length > 0 && (
            <ul className="divide-y rounded-lg border text-sm">
              {recent.items.map((item) => (
                <li key={item.run_id} className="space-y-0.5 px-3 py-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="font-medium tabular-nums">{when(item.started_at)}</b>
                    <RunResult status={item.status} manual={item.metadata?.trigger === "manual"} />
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {item.error_message ??
                      [duration(item.duration_ms), item.items_processed !== null ? t("history.items", { count: item.items_processed }) : ""]
                        .filter(Boolean)
                        .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!noRunLog && (
            <p className="mt-3">
              <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => onViewHistory(row.name)}>
                <CalendarClock aria-hidden />
                {t("sheet.task.viewAll")}
              </Button>
            </p>
          )}
        </div>
      </SheetFrame>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sheet.confirmRun.title", { task: jobLabel(row.name) })}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
            <p className="text-muted-foreground text-sm">{t("sheet.confirmRun.body")}</p>
            {warn ? (
              <p className={`flex items-start gap-2 text-sm ${warn.bad ? "font-medium text-destructive" : ""}`} data-slot="run-warning">
                <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${warn.bad ? "" : "text-warning"}`} aria-hidden />
                <span>{warn.text}</span>
              </p>
            ) : null}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("sheet.confirmRun.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant={row.deletes ? "destructive-solid" : "default"}
              onClick={() => void actions.run(row.name)}
            >
              {row.deletes
                ? t("sheet.confirmRun.confirmDeletes")
                : row.notifies
                  ? t("sheet.confirmRun.confirmNotifies")
                  : t("sheet.confirmRun.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ─── One run (from the history) ───────────────────────────────────────────────

export function RunSheet({
  run,
  onOpenTask,
  onClose,
}: {
  run: CronHistoryItem | null;
  onOpenTask: (name: string) => void;
  onClose: () => void;
}) {
  const { t, jobLabel, when, clock, duration, number, bold } = useSystemText();
  if (!run) return null;
  const manual = run.metadata?.trigger === "manual";
  const hasMeta = run.metadata && Object.keys(run.metadata).length > 0;
  let now: ReactNode;
  if (run.status === "failed") {
    now = (
      <NowLine tone="bad" icon={<AlertCircle className="size-4" />}>
        {t.rich("sheet.run.failed", { duration: duration(run.duration_ms), b: bold })}
      </NowLine>
    );
  } else if (run.status === "running") {
    now = (
      <NowLine icon={<Loader2 className="size-4 animate-spin" />}>
        {t.rich("sheet.run.running", { time: clock(run.started_at), b: bold })}
      </NowLine>
    );
  } else if (run.status === "skipped") {
    now = (
      <NowLine icon={<MinusCircle className="size-4" />}>{t.rich("sheet.run.skipped", { b: bold })}</NowLine>
    );
  } else {
    now = (
      <NowLine icon={<CheckCircle2 className="size-4" />}>
        {t.rich("sheet.run.completed", { duration: duration(run.duration_ms), b: bold })}
      </NowLine>
    );
  }
  return (
    <SheetFrame
      open
      onClose={onClose}
      context={t("sheet.run.context")}
      title={jobLabel(run.job_name)}
      sub={when(run.started_at)}
    >
      {now}
      {run.error_message && (
        <div>
          <SectionLabel>{run.status === "skipped" ? t("sheet.run.why") : t("sheet.run.error")}</SectionLabel>
          <ErrorBox text={run.error_message} />
        </div>
      )}
      <div>
        <SectionLabel>{t("sheet.facts")}</SectionLabel>
        <Facts
          rows={[
            [t("sheet.run.start"), <span className="tabular-nums" key="s">{when(run.started_at)}</span>],
            [t("sheet.run.duration"), <span className="tabular-nums" key="d">{duration(run.duration_ms)}</span>],
            [
              t("sheet.run.items"),
              run.items_processed === null ? (
                <span className="font-normal text-muted-foreground" key="i">{t("sheet.run.noItems")}</span>
              ) : (
                <span className="tabular-nums" key="i">{number(run.items_processed)}</span>
              ),
            ],
            [t("sheet.run.how"), manual ? t("sheet.run.manual") : t("sheet.run.scheduled")],
            [t("sheet.run.run"), <span className="font-mono text-xs" key="r">#{run.run_id}</span>],
          ]}
        />
      </div>
      {hasMeta && (
        <details className="rounded-lg border px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t("sheet.technical")}</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs">
            {JSON.stringify(run.metadata, null, 2)}
          </pre>
        </details>
      )}
      <p>
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => onOpenTask(run.job_name)}>
          {t("sheet.run.viewTask", { task: jobLabel(run.job_name) })}
        </Button>
      </p>
    </SheetFrame>
  );
}
