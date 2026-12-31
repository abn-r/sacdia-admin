"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import type {
  CronAlertsPage,
  CronHistoryItem,
  CronHistoryPage,
  CronJobDefinition,
  CronRunsSummary,
  HealthDetails,
  JobsOverview,
} from "@/lib/api/analytics";
import { useCanCapability } from "@/lib/auth/screen-catalog/use-screen-access";
import { CRON_JOB_NAMES } from "@/lib/system/cron-jobs";
import {
  buildAttention,
  buildFinding,
  buildTaskRows,
  failedJobKey,
  groupFailedJobs,
  reasonKey,
  type Block,
  type Finding,
} from "@/lib/system/system-model";
import { HISTORY_ANCHOR, buildSystemHref, type CronHistoryFilters } from "@/lib/system/system-view";
import { capitalizeFirst } from "@/lib/system/system-time";
import { AttentionPanel } from "./attention-panel";
import { HistorySection } from "./history-section";
import { QueuesPanel, ServicesPanel } from "./rail-panels";
import { SystemFreshness } from "./system-freshness";
import { JobSheet, JobsSheet, RunSheet, TaskSheet } from "./system-sheets";
import { SystemNowProvider, useSystemText } from "./system-text";
import { TasksTable } from "./tasks-table";
import { useSystemActions } from "./use-system-actions";

export type SystemScreenProps = {
  /** Server time (ISO) the data was read at: every relative date counts from it. */
  now: string;
  overview: Block<JobsOverview>;
  runs: Block<CronRunsSummary>;
  catalog: Block<CronJobDefinition[]>;
  alerts: Block<CronAlertsPage>;
  health: Block<HealthDetails>;
  history: Block<CronHistoryPage>;
  filters: CronHistoryFilters;
};

type SheetState =
  | { kind: "task"; name: string }
  | { kind: "job"; key: string }
  | { kind: "group"; id: string }
  | { kind: "queue"; queue: string }
  | { kind: "run"; run: CronHistoryItem }
  | null;

function FindingText({ finding }: { finding: Finding }) {
  const { t, list, when, jobLabel, bold } = useSystemText();
  if (finding.kind === "calm") {
    return (
      <>
        <b className="font-semibold">{t("finding.calmLead")}</b> {t("finding.calmRest")}
      </>
    );
  }
  const parts = finding.parts.map((p) =>
    p.kind === "tasks"
      ? t("finding.tasks", { count: p.count })
      : p.kind === "jobs"
        ? t("finding.jobs", { count: p.count, queues: p.queues })
        : t("finding.alerts", { count: p.count }),
  );
  const head = capitalizeFirst(list(parts));
  const task = finding.headTask;
  const tail = task
    ? task.streak > 1
      ? t("finding.tailStreak", { task: jobLabel(task.name), count: task.streak, when: when(task.at) })
      : t("finding.tailOnce", { task: jobLabel(task.name), when: when(task.at) })
    : "";
  return (
    <>
      {bold(`${head}.`)}
      {tail ? ` ${tail}` : ""}
    </>
  );
}

function ScreenBody(props: SystemScreenProps) {
  const { overview, runs, catalog, alerts, health, history, filters } = props;
  const { t, now } = useSystemText();
  const router = useRouter();
  const canRun = useCanCapability("admin-system-jobs", "run");
  const actions = useSystemActions();
  const [sheet, setSheet] = useState<SheetState>(null);

  const tasks = useMemo(
    () => buildTaskRows(catalog.ok ? catalog.data : undefined, runs.ok ? runs.data : undefined, now),
    [catalog, runs, now],
  );
  const failedJobs = useMemo(() => (overview.ok ? overview.data.recent_failed : []), [overview]);
  const openAlerts = useMemo(
    () => (alerts.ok ? alerts.data.items.filter((a) => !a.resolved_at) : []),
    [alerts],
  );
  const attention = useMemo(
    () => buildAttention({ tasks: runs.ok ? tasks : [], alerts: openAlerts, failedJobs }),
    [runs.ok, tasks, openAlerts, failedJobs],
  );

  const complete = overview.ok && runs.ok && alerts.ok;
  const attentionError = [overview, runs, alerts].find((b) => !b.ok) ?? null;
  const finding = buildFinding({
    attention,
    queues: overview.ok ? overview.data.queues : [],
    complete,
  });
  const alertCheckAt = tasks.find((r) => r.name === "cron-alert-check")?.lastRun?.started_at ?? null;
  const taskNames = catalog.ok ? catalog.data.map((j) => j.job_name) : [...CRON_JOB_NAMES];

  const close = () => setSheet(null);
  const openJob = (job: Parameters<typeof failedJobKey>[0]) => setSheet({ kind: "job", key: failedJobKey(job) });

  function viewHistory(name: string) {
    setSheet(null);
    router.push(`${buildSystemHref({ job_name: name, page: 1 })}#${HISTORY_ANCHOR}`, { scroll: false });
    setTimeout(
      () => document.getElementById(HISTORY_ANCHOR)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      0,
    );
  }

  // Sheets are derived from the latest data: a job retried elsewhere simply disappears.
  const sheetJob = sheet?.kind === "job" ? (failedJobs.find((j) => failedJobKey(j) === sheet.key) ?? null) : null;
  const groups = useMemo(() => groupFailedJobs(failedJobs), [failedJobs]);
  const sheetGroup = sheet?.kind === "group" ? (groups.find((g) => g.id === sheet.id) ?? null) : null;
  const sheetTask = sheet?.kind === "task" ? (tasks.find((r) => r.name === sheet.name) ?? null) : null;
  const queueCounts = overview.ok ? overview.data.queues : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        description={finding ? <FindingText finding={finding} /> : undefined}
        actions={<SystemFreshness />}
      />

      <AttentionPanel
        items={attention}
        complete={complete}
        error={attentionError && !attentionError.ok ? attentionError : null}
        alertCheckAt={alertCheckAt}
        actions={actions}
        onOpenTask={(name) => setSheet({ kind: "task", name })}
        onOpenJob={(group) => {
          const only = group.jobs[0];
          if (only) openJob(only);
        }}
        onOpenGroup={(group) => setSheet({ kind: "group", id: group.id })}
      />

      <div className="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_300px]">
        <div className="order-2 min-w-0 min-[1100px]:order-1">
          <TasksTable
            rows={tasks}
            error={!runs.ok ? runs : null}
            catalogMissing={!catalog.ok && runs.ok}
            selected={sheet?.kind === "task" ? sheet.name : null}
            onOpenTask={(name) => setSheet({ kind: "task", name })}
          />
        </div>
        <div className="order-1 grid gap-4 max-sm:grid-cols-1 sm:grid-cols-2 min-[1100px]:order-2 min-[1100px]:grid-cols-1">
          <QueuesPanel
            queues={overview.ok ? { ok: true, data: overview.data.queues } : overview}
            onOpenQueue={(queue) => setSheet({ kind: "queue", queue })}
          />
          <ServicesPanel health={health} />
        </div>
      </div>

      <HistorySection
        history={history}
        filters={filters}
        taskNames={taskNames}
        onOpenRun={(run) => setSheet({ kind: "run", run })}
      />

      <p className="flex items-start gap-2 text-muted-foreground text-xs leading-[1.4]">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{canRun ? t("scope.super") : t("scope.read")}</span>
      </p>

      {sheet?.kind === "task" && (
        <TaskSheet
          key={sheet.name}
          row={sheetTask}
          alert={openAlerts.find((a) => a.job_name === sheet.name) ?? null}
          actions={actions}
          onViewHistory={viewHistory}
          onClose={close}
        />
      )}
      {sheet?.kind === "job" && sheetJob && (
        <JobSheet
          job={sheetJob}
          sameReason={failedJobs.filter(
            (j) => j !== sheetJob && j.queue === sheetJob.queue && reasonKey(j.failed_reason) === reasonKey(sheetJob.failed_reason),
          )}
          actions={actions}
          onOpenJob={openJob}
          onClose={close}
        />
      )}
      {sheet?.kind === "group" && sheetGroup && (
        <QueueJobsSheet
          mode="group"
          queue={sheetGroup.queue}
          jobs={sheetGroup.jobs}
          failedTotal={null}
          actions={actions}
          onOpenJob={openJob}
          onClose={close}
        />
      )}
      {sheet?.kind === "queue" && (
        <QueueJobsSheet
          mode="queue"
          queue={sheet.queue}
          jobs={failedJobs.filter((j) => j.queue === sheet.queue)}
          failedTotal={queueCounts.find((q) => q.name === sheet.queue)?.failed ?? null}
          actions={actions}
          onOpenJob={openJob}
          onClose={close}
        />
      )}
      {sheet?.kind === "run" && (
        <RunSheet run={sheet.run} onOpenTask={(name) => setSheet({ kind: "task", name })} onClose={close} />
      )}
    </div>
  );
}

function QueueJobsSheet({
  mode,
  queue,
  jobs,
  failedTotal,
  actions,
  onOpenJob,
  onClose,
}: {
  /** `group`: failed jobs with one reason; `queue`: every failed job of the queue. */
  mode: "group" | "queue";
  queue: string;
  jobs: Parameters<typeof JobsSheet>[0]["jobs"];
  failedTotal: number | null;
  actions: Parameters<typeof JobsSheet>[0]["actions"];
  onOpenJob: Parameters<typeof JobsSheet>[0]["onOpenJob"];
  onClose: () => void;
}) {
  const { t, queueLabel } = useSystemText();
  return (
    <JobsSheet
      title={
        mode === "group"
          ? t("sheet.jobs.titleGroup", { count: jobs.length, queue: queueLabel(queue) })
          : t("sheet.jobs.titleQueue", { queue: queueLabel(queue) })
      }
      sub={mode === "group" ? t("sheet.jobs.subGroup") : t("sheet.jobs.subQueue", { count: failedTotal ?? jobs.length })}
      queue={queue}
      jobs={jobs}
      queueFailedTotal={failedTotal}
      actions={actions}
      onOpenJob={onOpenJob}
      onClose={onClose}
    />
  );
}

export function SystemScreen(props: SystemScreenProps) {
  return (
    <SystemNowProvider now={props.now}>
      <ScreenBody {...props} />
    </SystemNowProvider>
  );
}
