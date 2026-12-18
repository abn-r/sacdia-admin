import type {
  CronAlert,
  CronJobDefinition,
  CronJobStats,
  CronRecentRun,
  CronRunsSummary,
  FailedJob,
} from "@/lib/api/analytics";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import {
  CRON_JOB_NAMES,
  cronJobDeletes,
  cronJobHasNoRunLog,
  cronJobNotifies,
  cronJobQueued,
} from "./cron-jobs";
import {
  SCHEDULE_GROUPS,
  describeSchedule,
  scheduleGroup,
  type ScheduleGroup,
  type ScheduleWords,
} from "./cron-schedule";

/** One block of the page: loaded, or failed on its own without blanking the rest. */
export type Block<T> = { ok: true; data: T } | { ok: false; error: ErrorStateFromError };

// ─── Scheduled tasks ──────────────────────────────────────────────────────────

export type TaskRow = {
  name: string;
  schedule: string | null;
  timeZone: string | null;
  nextRunAt: string | null;
  /** null when the catalog could not be loaded (no schedule to read). */
  words: ScheduleWords | null;
  group: ScheduleGroup;
  /** Backend description: only the fallback for a job the admin has no text for. */
  backendDescription: string | null;
  runnable: boolean;
  lastRun: CronRecentRun | null;
  failures7d: number;
  runs7d: number;
  /** Failed runs since the last completed one. */
  streak: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  notifies: boolean;
  deletes: boolean;
  queued: boolean;
  /** The backend never writes run rows for this job by design: no runs is not «never ran». */
  noRunLog: boolean;
  /** The LAST run failed. */
  failing: boolean;
};

/**
 * Catalog first (backend order), then jobs only seen in runs data. Without the
 * catalog the known jobs still list, with no schedule and no next run.
 */
export function buildTaskRows(
  catalog: CronJobDefinition[] | undefined,
  runs: CronRunsSummary | undefined,
  at: Date = new Date(),
): TaskRow[] {
  const recent = new Map<string, CronRecentRun>((runs?.recent ?? []).map((r) => [r.job_name, r]));
  const stats = new Map<string, CronJobStats>((runs?.stats ?? []).map((s) => [s.job_name, s]));

  const defs = new Map<string, CronJobDefinition | null>();
  for (const job of catalog ?? []) defs.set(job.job_name, job);
  const extra = [
    ...(catalog ? [] : CRON_JOB_NAMES),
    ...(runs?.recent ?? []).map((r) => r.job_name),
    ...(runs?.stats ?? []).map((s) => s.job_name),
  ];
  for (const name of extra) if (!defs.has(name)) defs.set(name, null);

  return [...defs.entries()].map(([name, def]) => {
    const lastRun = recent.get(name) ?? null;
    const st = stats.get(name);
    const failing = lastRun?.status === "failed";
    const words = def ? describeSchedule(def.schedule, def.time_zone, { at }) : null;
    return {
      name,
      schedule: def?.schedule || null,
      timeZone: def?.time_zone ?? null,
      nextRunAt: def?.next_run_at ?? null,
      words,
      group: words ? scheduleGroup(words) : "other",
      backendDescription: def?.description || null,
      runnable: def?.runnable ?? false,
      lastRun,
      failures7d: st?.failures_7d ?? 0,
      runs7d: st?.total_runs_7d ?? 0,
      streak: failing ? Math.max(1, st?.consecutive_failures ?? 0) : 0,
      lastSuccessAt: st?.last_success ?? null,
      lastFailureAt: st?.last_failure ?? null,
      notifies: cronJobNotifies(name),
      deletes: cronJobDeletes(name),
      queued: cronJobQueued(name),
      noRunLog: cronJobHasNoRunLog(name),
      failing,
    };
  });
}

export const TASK_FILTERS = ["all", "failing", "notifies", "deletes"] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];

export function taskMatchesFilter(row: TaskRow, filter: TaskFilter): boolean {
  switch (filter) {
    case "failing":
      return row.failures7d > 0 || row.failing;
    case "notifies":
      return row.notifies;
    case "deletes":
      return row.deletes;
    default:
      return true;
  }
}

export function countTasksByFilter(rows: TaskRow[]): Record<TaskFilter, number> {
  return Object.fromEntries(
    TASK_FILTERS.map((f) => [f, rows.filter((r) => taskMatchesFilter(r, f)).length]),
  ) as Record<TaskFilter, number>;
}

/** Rows grouped by how often they run, in a fixed order; empty groups are left out. */
export function groupTaskRows(rows: TaskRow[]): { group: ScheduleGroup; rows: TaskRow[] }[] {
  return SCHEDULE_GROUPS.map((group) => ({ group, rows: rows.filter((r) => r.group === group) })).filter(
    (g) => g.rows.length > 0,
  );
}

// ─── Failed jobs ──────────────────────────────────────────────────────────────

export type FailedJobGroup = {
  /** `queue|reason`: stable id of the group. */
  id: string;
  queue: string;
  reason: string | null;
  jobs: FailedJob[];
  /** Newest failure time (ISO) or null when none carries one. */
  at: string | null;
};

/** Identity of a failed job inside the page (a job id is only unique per queue). */
export function failedJobKey(job: FailedJob): string {
  return `${job.queue}:${job.job_id ?? "none"}:${job.timestamp ?? ""}`;
}

function newest(values: (string | null)[]): string | null {
  return values.filter((v): v is string => !!v).sort().pop() ?? null;
}

/**
 * Identity of a failure reason: the digits are replaced so «invocation in 937»
 * and «invocation in 927» (the same error at another line) are one reason.
 */
export function reasonKey(reason: string | null | undefined): string {
  return (reason ?? "").replace(/\d+/g, "#");
}

const REASON_MAX = 120;

/**
 * A failure reason for a list: its first sentence, or its first 120
 * characters followed by «…» when it runs longer. The sheets keep the full text.
 */
export function shortenReason(reason: string, max: number = REASON_MAX): string {
  const text = reason.replace(/\s+/g, " ").trim();
  const sentence = /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
  if (sentence.length <= max) return sentence;
  return `${sentence.slice(0, max).trimEnd()}…`;
}

/**
 * Failed jobs grouped by queue + reason (digits ignored), newest group first.
 * Inside a group the newest job comes first and gives the displayed reason.
 */
export function groupFailedJobs(jobs: FailedJob[]): FailedJobGroup[] {
  const groups = new Map<string, FailedJobGroup>();
  for (const job of jobs) {
    const id = `${job.queue}|${reasonKey(job.failed_reason)}`;
    const group = groups.get(id);
    if (group) group.jobs.push(job);
    else groups.set(id, { id, queue: job.queue, reason: job.failed_reason, jobs: [job], at: null });
  }
  for (const g of groups.values()) {
    g.jobs = sortNewestFirst(g.jobs, (j) => j.timestamp);
    g.reason = g.jobs[0]?.failed_reason ?? null;
    g.at = newest(g.jobs.map((j) => j.timestamp));
  }
  return sortNewestFirst([...groups.values()], (g) => g.at);
}

function sortNewestFirst<T>(items: T[], at: (item: T) => string | null): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (at(b.item) ?? "").localeCompare(at(a.item) ?? "") || a.index - b.index)
    .map((x) => x.item);
}

// ─── What needs someone ───────────────────────────────────────────────────────

export type AttentionItem =
  | { kind: "task"; id: string; at: string; task: TaskRow; alert: CronAlert | null }
  | {
      kind: "alert";
      id: string;
      /** When the newest alert of the group fired. */
      at: string;
      /** The newest alert of the group: the sentence is built from it. */
      alert: CronAlert;
      /** Every open alert of the same task + condition, newest first (at least `alert`). */
      alerts: CronAlert[];
      /** When the oldest alert of the group fired. */
      firstAt: string;
      /** null when the alert is about a job missing from the catalog and the runs. */
      task: TaskRow | null;
      /** Last run of the task when it completed after the alert fired. */
      recoveredAt: string | null;
    }
  | { kind: "jobs"; id: string; at: string | null; group: FailedJobGroup };

/**
 * The panel «Necesita atención», in the order of the study: tasks whose last
 * run failed, then open alerts of tasks not already listed, then failed jobs
 * grouped by queue + reason. Newest first inside each kind.
 */
export function buildAttention(input: {
  tasks: TaskRow[];
  alerts: CronAlert[];
  failedJobs: FailedJob[];
}): AttentionItem[] {
  const byName = new Map(input.tasks.map((t) => [t.name, t]));
  const openAlerts = input.alerts.filter((a) => !a.resolved_at);
  const alertOf = (name: string) => openAlerts.find((a) => a.job_name === name) ?? null;

  const failing = input.tasks.filter((t) => t.failing && t.lastRun);
  const taskItems: AttentionItem[] = sortNewestFirst(failing, (t) => t.lastRun?.started_at ?? null).map(
    (task) => ({
      kind: "task" as const,
      id: `task:${task.name}`,
      at: task.lastRun?.started_at ?? "",
      task,
      alert: alertOf(task.name),
    }),
  );

  const failingNames = new Set(failing.map((t) => t.name));
  // The backend alerts again every 6 h while a condition holds: one item per task + condition.
  const byCondition = new Map<string, CronAlert[]>();
  for (const alert of openAlerts) {
    if (failingNames.has(alert.job_name)) continue;
    const key = `${alert.job_name}|${alert.condition}`;
    const list = byCondition.get(key);
    if (list) list.push(alert);
    else byCondition.set(key, [alert]);
  }
  const alertItems: AttentionItem[] = sortNewestFirst(
    [...byCondition.entries()].map(([key, list]) => ({
      key,
      alerts: sortNewestFirst(list, (a) => a.alerted_at),
    })),
    (g) => g.alerts[0]?.alerted_at ?? null,
  ).flatMap(({ key, alerts }) => {
    const alert = alerts[0];
    const oldest = alerts[alerts.length - 1];
    if (!alert || !oldest) return [];
    const task = byName.get(alert.job_name) ?? null;
    const last = task?.lastRun;
    const recoveredAt =
      last && last.status === "completed" && last.started_at > alert.alerted_at ? last.started_at : null;
    return [
      {
        kind: "alert" as const,
        id: `alert:${key}`,
        at: alert.alerted_at,
        alert,
        alerts,
        firstAt: oldest.alerted_at,
        task,
        recoveredAt,
      },
    ];
  });

  const jobItems: AttentionItem[] = groupFailedJobs(input.failedJobs).map((group) => ({
    kind: "jobs" as const,
    id: `jobs:${group.id}`,
    at: group.at,
    group,
  }));

  return [...taskItems, ...alertItems, ...jobItems];
}

// ─── The finding under the title ──────────────────────────────────────────────

export type FindingPart =
  | { kind: "tasks"; count: number }
  | { kind: "jobs"; count: number; queues: number }
  | { kind: "alerts"; count: number };

export type Finding =
  | { kind: "calm" }
  | {
      kind: "issues";
      parts: FindingPart[];
      /** The task named after the sentence: the most recent failing one. */
      headTask: { name: string; streak: number; at: string } | null;
    };

/**
 * What fails, in one sentence for the page header. `complete` is false when a
 * block did not load: then «todo corre bien» cannot be claimed.
 * Returns null when there is nothing to say.
 */
export function buildFinding(input: {
  attention: AttentionItem[];
  /** Failed jobs per queue from the overview (counts, not the listed sample). */
  queues: { failed: number }[];
  complete: boolean;
}): Finding | null {
  const tasks = input.attention.filter((i) => i.kind === "task");
  // Counts the alerts themselves, not the grouped items.
  const alertCount = input.attention.reduce((sum, i) => sum + (i.kind === "alert" ? i.alerts.length : 0), 0);
  const failedJobs = input.queues.reduce((sum, q) => sum + q.failed, 0);
  const parts: FindingPart[] = [];
  if (tasks.length) parts.push({ kind: "tasks", count: tasks.length });
  if (failedJobs) parts.push({ kind: "jobs", count: failedJobs, queues: input.queues.filter((q) => q.failed > 0).length });
  if (alertCount) parts.push({ kind: "alerts", count: alertCount });
  if (!parts.length) return input.complete ? { kind: "calm" } : null;
  const head = tasks[0];
  return {
    kind: "issues",
    parts,
    headTask:
      head && head.kind === "task"
        ? { name: head.task.name, streak: head.task.streak, at: head.at }
        : null,
  };
}

// ─── Alerts in words ──────────────────────────────────────────────────────────

export type AlertWords =
  | { condition: "consecutive_failures"; count: number | null }
  | { condition: "duration"; tookMs: number | null; limitMs: number | null }
  | { condition: "failure_rate"; failed: number | null; total: number | null }
  | { condition: "unknown" };

function detailText(details: CronAlert["details"]): string {
  const text = details?.conditionDetail;
  return typeof text === "string" ? text : "";
}

/**
 * Reads the figures out of the backend's English `conditionDetail` so the
 * screen can say them in Spanish. A shape it cannot read keeps the condition
 * with no figures (the sentence still reads well without them).
 */
export function describeAlert(alert: Pick<CronAlert, "condition" | "details">): AlertWords {
  const text = detailText(alert.details);
  switch (alert.condition) {
    case "consecutive_failures": {
      const m = /(\d+)\s+consecutive failures/.exec(text);
      return { condition: "consecutive_failures", count: m ? Number(m[1]) : null };
    }
    case "duration": {
      const m = /took (\d+) ms \(threshold: (\d+) ms\)/.exec(text);
      return { condition: "duration", tookMs: m ? Number(m[1]) : null, limitMs: m ? Number(m[2]) : null };
    }
    case "failure_rate": {
      const m = /\((\d+)\/(\d+) runs failed/.exec(text);
      return { condition: "failure_rate", failed: m ? Number(m[1]) : null, total: m ? Number(m[2]) : null };
    }
    default:
      return { condition: "unknown" };
  }
}
