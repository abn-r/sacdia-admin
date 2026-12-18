"use client";

import type { ReactNode } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import type { CronAlert } from "@/lib/api/analytics";
import { useCanCapability } from "@/lib/auth/screen-catalog/use-screen-access";
import { getQueueKey } from "@/lib/system/system-queues";
import {
  describeAlert,
  shortenReason,
  type AttentionItem,
  type Block,
  type FailedJobGroup,
} from "@/lib/system/system-model";
import { useSystemText } from "./system-text";
import type { SystemActions } from "./use-system-actions";

const ITEM = "flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap";
const SMALL = "mt-0.5 block max-w-[88ch] text-xs leading-[1.4] text-muted-foreground";

export type AttentionPanelProps = {
  items: AttentionItem[];
  /** Overview and runs both loaded: only then can the panel say «nothing needs attention». */
  complete: boolean;
  /** One of the blocks that feed the panel failed to load. */
  error: Extract<Block<unknown>, { ok: false }> | null;
  /** When the check of failing tasks last ran (ISO), for the calm line. */
  alertCheckAt: string | null;
  actions: SystemActions;
  onOpenTask: (name: string) => void;
  onOpenJob: (group: FailedJobGroup) => void;
  onOpenGroup: (group: FailedJobGroup) => void;
};

export function AttentionPanel(props: AttentionPanelProps) {
  const { t, when } = useSystemText();
  const canResolve = useCanCapability("admin-system-jobs", "resolve_alert");
  const canRetry = useCanCapability("admin-system-jobs", "retry");
  const { items, complete, error, alertCheckAt } = props;

  if (!complete && items.length === 0) {
    return (
      <section aria-labelledby="sys-att" className="rounded-xl border bg-card">
        <PanelHeader id="sys-att" title={t("attention.title")} />
        <div className="px-4 pb-2">
          <ErrorState
            variant="inline"
            kind={error?.error.kind ?? "error"}
            title={`${t("blocks.attention")} ${t("blocks.hint")}`}
            retry
          />
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section aria-labelledby="sys-att" className="rounded-xl border bg-card" data-calm="true">
        <div className={ITEM}>
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <p className="min-w-0 flex-1 text-sm leading-5">
            <b id="sys-att" className="font-semibold">
              {t("attention.calmTitle")}
            </b>
            <span className={SMALL}>
              {t("attention.calmBody")}
              {alertCheckAt ? ` ${t("attention.calmCheck", { when: when(alertCheckAt) })}` : ""}
            </span>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="sys-att" className="rounded-xl border bg-card">
      <PanelHeader id="sys-att" title={t("attention.title")} count={items.length} />
      {!complete && (
        <div className="px-4">
          <ErrorState
            variant="inline"
            kind={error?.error.kind ?? "error"}
            title={`${t("blocks.attention")} ${t("blocks.hint")}`}
            retry
          />
        </div>
      )}
      <ul className="divide-y border-t">
        {items.map((item) => (
          <li key={item.id}>
            {item.kind === "task" && (
              <TaskItem item={item} {...props} canResolve={canResolve} />
            )}
            {item.kind === "alert" && <AlertItem item={item} {...props} canResolve={canResolve} />}
            {item.kind === "jobs" && <JobsItem item={item} {...props} canRetry={canRetry} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PanelHeader({ id, title, count, aside }: { id: string; title: string; count?: number; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 px-4 pt-3 pb-2">
      <h2 id={id} className="font-semibold text-sm tracking-tight">
        {title}
      </h2>
      {count !== undefined && <span className="text-muted-foreground text-xs tabular-nums">{count}</span>}
      {aside ? <span className="ml-auto text-muted-foreground text-xs">{aside}</span> : null}
    </div>
  );
}

function ResolveButton({
  alert,
  actions,
}: {
  alert: CronAlert;
  actions: SystemActions;
}) {
  const { t } = useSystemText();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={actions.isResolving(alert)}
      onClick={() => void actions.resolve(alert)}
    >
      {t("attention.resolve")}
    </Button>
  );
}

/** One button for a group of repeated alerts: resolves every one of them. */
function ResolveAllButton({ alerts, actions }: { alerts: CronAlert[]; actions: SystemActions }) {
  const { t } = useSystemText();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={actions.isResolvingMany(alerts)}
      onClick={() => void actions.resolveMany(alerts)}
    >
      {t("attention.resolveAll", { count: alerts.length })}
    </Button>
  );
}

function TaskItem({
  item,
  actions,
  onOpenTask,
  canResolve,
}: AttentionPanelProps & {
  item: Extract<AttentionItem, { kind: "task" }>;
  canResolve: boolean;
}) {
  const { t, jobLabel, when, bold } = useSystemText();
  const { task, alert } = item;
  const run = task.lastRun;
  const title =
    task.streak > 1
      ? t.rich("attention.taskStreak", {
          task: jobLabel(task.name),
          count: task.streak,
          when: when(run?.started_at),
          b: bold,
        })
      : t.rich("attention.taskOnce", {
          task: jobLabel(task.name),
          when: when(run?.started_at),
          b: bold,
        });
  const detail = [
    run?.error_message ?? "",
    alert ? t("attention.alertSent", { when: when(alert.alerted_at) }) : "",
    task.nextRunAt ? t("attention.next", { when: when(task.nextRunAt) }) : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={ITEM} data-kind="task">
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="min-w-0 flex-1 text-sm leading-5">
        {title}
        {detail ? <small className={SMALL}>{detail}</small> : null}
      </p>
      <span className="flex shrink-0 gap-2 max-sm:w-full">
        <Button type="button" variant="outline" size="sm" onClick={() => onOpenTask(task.name)}>
          {t("attention.seeTask")}
        </Button>
        {canResolve && alert ? <ResolveButton alert={alert} actions={actions} /> : null}
      </span>
    </div>
  );
}

function AlertItem({
  item,
  actions,
  onOpenTask,
  canResolve,
}: AttentionPanelProps & {
  item: Extract<AttentionItem, { kind: "alert" }>;
  canResolve: boolean;
}) {
  const { t, jobLabel, when, alertSentence, alertCount, bold } = useSystemText();
  const { alert, alerts, recoveredAt } = item;
  const words = describeAlert(alert);
  const task = jobLabel(alert.job_name);
  const titleKey =
    words.condition === "duration"
      ? "attention.alertDuration"
      : words.condition === "consecutive_failures"
        ? "attention.alertConsecutive"
        : words.condition === "failure_rate"
          ? "attention.alertRate"
          : "attention.alertUnknown";
  const sentence = alertSentence(alert);
  const detail = [
    sentence.replace(/\.$/, "") + ".",
    t("attention.alertSent", { when: when(alert.alerted_at) }),
    alerts.length > 1 ? `${alertCount(alerts.length, item.firstAt)}.` : "",
    recoveredAt ? t("attention.recovered", { when: when(recoveredAt) }) : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={ITEM} data-kind="alert">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0 flex-1 text-sm leading-5">
        {t.rich(titleKey, { task, b: bold })}
        <small className={SMALL}>{detail}</small>
      </p>
      <span className="flex shrink-0 gap-2 max-sm:w-full">
        {item.task ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenTask(alert.job_name)}>
            {t("attention.seeTask")}
          </Button>
        ) : null}
        {canResolve ? (
          alerts.length > 1 ? (
            <ResolveAllButton alerts={alerts} actions={actions} />
          ) : (
            <ResolveButton alert={alert} actions={actions} />
          )
        ) : null}
      </span>
    </div>
  );
}

function JobsItem({
  item,
  onOpenJob,
  onOpenGroup,
  canRetry,
}: AttentionPanelProps & {
  item: Extract<AttentionItem, { kind: "jobs" }>;
  canRetry: boolean;
}) {
  const { t, queueLabel, jobName, when, whenCap, bold } = useSystemText();
  const { group } = item;
  const n = group.jobs.length;
  const queueKey = getQueueKey(group.queue);
  const first = group.jobs[0];
  const what =
    n === 1 && first
      ? t.rich("attention.jobOne", { name: jobName(first.name), b: bold })
      : t.rich("attention.jobMany", {
          what: queueKey ? t(`queues.${queueKey}.noun`, { count: n }) : String(n),
          b: bold,
        });
  const hint = queueKey === "notifications" ? t("queues.notifications.hint") : "";
  const detail = [
    group.reason ? shortenReason(group.reason) : t("attention.noReason"),
    group.at ? (n > 1 ? t("attention.lastOne", { when: when(group.at) }) : t("attention.lastAt", { when: whenCap(group.at) })) : "",
    hint,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={ITEM} data-kind="jobs">
      <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="min-w-0 flex-1 text-sm leading-5">
        {what} <span className="text-muted-foreground">{t("attention.inQueue", { queue: queueLabel(group.queue) })}</span>
        <small className={SMALL}>{detail}</small>
      </p>
      <span className="flex shrink-0 gap-2 max-sm:w-full">
        {n === 1 ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenJob(group)}>
            {canRetry ? t("attention.seeRetryJob") : t("attention.seeJob")}
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenGroup(group)}>
            {t("attention.seeJobs", { count: n })}
          </Button>
        )}
      </span>
    </div>
  );
}
