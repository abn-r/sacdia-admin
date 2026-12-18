import { describe, expect, it } from "vitest";
import type {
  CronAlert,
  CronJobDefinition,
  CronJobStats,
  CronRecentRun,
  FailedJob,
} from "@/lib/api/analytics";
import {
  buildAttention,
  buildFinding,
  buildTaskRows,
  countTasksByFilter,
  describeAlert,
  failedJobKey,
  groupFailedJobs,
  groupTaskRows,
  reasonKey,
  shortenReason,
  taskMatchesFilter,
} from "./system-model";

const AT = new Date("2026-12-17T16:42:00Z");

function def(job_name: string, schedule: string, time_zone: string | null = "UTC"): CronJobDefinition {
  return { job_name, schedule, time_zone, runnable: true, description: `backend ${job_name}`, next_run_at: "2026-12-18T00:00:00Z" };
}

function run(job_name: string, status: string, started_at: string, extra: Partial<CronRecentRun> = {}): CronRecentRun {
  return {
    job_name,
    run_id: 1,
    started_at,
    ended_at: null,
    status,
    duration_ms: 400,
    items_processed: null,
    error_message: status === "failed" ? "boom" : null,
    trigger: "scheduled",
    triggered_by: null,
    ...extra,
  };
}

function stats(job_name: string, extra: Partial<CronJobStats> = {}): CronJobStats {
  return {
    job_name,
    avg_duration_ms_30d: null,
    failure_rate_7d: null,
    last_success: null,
    last_failure: null,
    total_runs_7d: 7,
    failures_7d: 0,
    consecutive_failures: 0,
    ...extra,
  };
}

function alert(id: number, job_name: string, alerted_at: string, condition = "consecutive_failures", resolved_at: string | null = null): CronAlert {
  return { id, job_name, condition, details: null, alerted_at, resolved_at };
}

function failed(queue: string, name: string, reason: string | null, timestamp: string | null, job_id: string | number | null = 1): FailedJob {
  return { job_id, queue, name, failed_reason: reason, attempts: 3, timestamp };
}

const CATALOG = [
  def("activities-reminder", "*/15 * * * *"),
  def("monthly-reports-reminders", "0 9 * * *", "America/Mexico_City"),
  def("data-export-cleanup", "0 4 * * *"),
  def("quarterly-reports-auto-generate", "0 3 * * *"),
  def("finance-period-closing", "0 0 1 * *", "America/Mexico_City"),
];
const RUNS = {
  recent: [
    run("activities-reminder", "completed", "2026-12-17T16:30:00Z"),
    run("monthly-reports-reminders", "failed", "2026-12-17T15:00:00Z"),
    run("data-export-cleanup", "completed", "2026-12-17T04:00:00Z"),
    run("quarterly-reports-auto-generate", "completed", "2026-12-17T03:00:00Z", { duration_ms: 432_000 }),
  ],
  stats: [
    stats("activities-reminder", { total_runs_7d: 672 }),
    stats("monthly-reports-reminders", { failures_7d: 3, consecutive_failures: 3 }),
    stats("quarterly-reports-auto-generate", { failures_7d: 1 }),
    stats("data-export-cleanup"),
    stats("finance-period-closing", { total_runs_7d: 0 }),
  ],
};

describe("buildTaskRows", () => {
  const rows = buildTaskRows(CATALOG, RUNS, AT);
  const byName = (n: string) => rows.find((r) => r.name === n)!;

  it("marks the jobs without a run log, with or without runs", () => {
    const rows = buildTaskRows(
      [def("cron-alert-check", "*/15 * * * *"), def("a-task", "0 9 * * *")],
      { recent: [], stats: [] },
      AT,
    );
    expect(rows.map((r) => [r.name, r.noRunLog, r.lastRun])).toEqual([
      ["cron-alert-check", true, null],
      ["a-task", false, null],
    ]);
  });

  it("keeps the catalog order and joins runs, stats and flags", () => {
    expect(rows.map((r) => r.name)).toEqual(CATALOG.map((j) => j.job_name));
    const reminders = byName("monthly-reports-reminders");
    expect(reminders).toMatchObject({ failing: true, streak: 3, failures7d: 3, runs7d: 7, notifies: true, group: "daily" });
    expect(reminders.words).toEqual({ kind: "daily", time: "09:00" });
    expect(byName("data-export-cleanup").deletes).toBe(true);
    expect(byName("activities-reminder").group).toBe("frequent");
    expect(byName("finance-period-closing")).toMatchObject({ runs7d: 0, lastRun: null, queued: true, group: "monthly" });
  });

  it("lists the known jobs without schedule when the catalog failed", () => {
    const noCatalog = buildTaskRows(undefined, RUNS, AT);
    expect(noCatalog).toHaveLength(24);
    expect(noCatalog.every((r) => r.words === null && r.nextRunAt === null && r.group === "other")).toBe(true);
    expect(noCatalog.find((r) => r.name === "monthly-reports-reminders")?.failing).toBe(true);
  });

  it("adds a job seen only in the runs data", () => {
    const extra = buildTaskRows(CATALOG, { recent: [run("brand-new-job", "completed", "2026-12-17T16:00:00Z")], stats: [] }, AT);
    expect(extra.at(-1)).toMatchObject({ name: "brand-new-job", schedule: null, notifies: false });
  });

  it("counts a failing task as failed at least once even without stats", () => {
    const solo = buildTaskRows(CATALOG, { recent: [run("activities-reminder", "failed", "2026-12-17T16:00:00Z")], stats: [] }, AT);
    expect(solo.find((r) => r.name === "activities-reminder")?.streak).toBe(1);
  });
});

describe("filters and counts", () => {
  const rows = buildTaskRows(CATALOG, RUNS, AT);

  it("counts each chip", () => {
    // failing: the last run failed (reminders) or it failed at least once this week (quarterly)
    expect(countTasksByFilter(rows)).toEqual({ all: 5, failing: 2, notifies: 2, deletes: 1 });
  });

  it("filters rows", () => {
    expect(rows.filter((r) => taskMatchesFilter(r, "failing")).map((r) => r.name)).toEqual([
      "monthly-reports-reminders",
      "quarterly-reports-auto-generate",
    ]);
    expect(rows.filter((r) => taskMatchesFilter(r, "notifies")).map((r) => r.name)).toEqual([
      "activities-reminder",
      "monthly-reports-reminders",
    ]);
    expect(rows.filter((r) => taskMatchesFilter(r, "deletes")).map((r) => r.name)).toEqual(["data-export-cleanup"]);
    expect(rows.filter((r) => taskMatchesFilter(r, "all"))).toHaveLength(5);
  });

  it("groups by frequency in a fixed order and drops empty groups", () => {
    expect(groupTaskRows(rows).map((g) => [g.group, g.rows.length])).toEqual([
      ["frequent", 1],
      ["daily", 3],
      ["monthly", 1],
    ]);
  });
});

describe("groupFailedJobs", () => {
  const jobs = [
    failed("emails", "email.password-reset", "cap", "2026-12-16T22:14:00Z", 1),
    failed("emails", "email.password-reset", "cap", "2026-12-16T22:31:00Z", 2),
    failed("notifications", "send-to-user", "token", "2026-12-17T09:47:00Z", 3),
    failed("emails", "email.invitation", "other reason", "2026-12-15T10:00:00Z", 4),
    failed("background-jobs", "data-export.generate", null, null, 5),
  ];

  it("groups by queue + reason, newest first", () => {
    const groups = groupFailedJobs(jobs);
    expect(groups.map((g) => [g.queue, g.reason, g.jobs.length])).toEqual([
      ["notifications", "token", 1],
      ["emails", "cap", 2],
      ["emails", "other reason", 1],
      ["background-jobs", null, 1],
    ]);
    expect(groups[1]?.at).toBe("2026-12-16T22:31:00Z");
    expect(groups[3]?.at).toBeNull();
  });

  it("puts «invocation in 937» and «invocation in 927» in one group, showing the newest reason", () => {
    const groups = groupFailedJobs([
      failed("notifications", "send-to-user", "Invalid invocation in 927 bad uuid", "2026-12-16T10:00:00Z", 1),
      failed("notifications", "send-to-user", "Invalid invocation in 937 bad uuid", "2026-12-17T10:00:00Z", 2),
      failed("notifications", "send-to-user", "Another failure", "2026-12-15T10:00:00Z", 3),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.jobs).toHaveLength(2);
    expect(groups[0]?.reason).toBe("Invalid invocation in 937 bad uuid");
    expect(groups[0]?.jobs[0]?.job_id).toBe(2);
  });

  it("builds an id per job that does not clash across queues", () => {
    expect(failedJobKey(failed("emails", "a", null, "t", 1))).not.toBe(failedJobKey(failed("notifications", "a", null, "t", 1)));
  });
});

describe("buildAttention", () => {
  const tasks = buildTaskRows(
    [def("a-task", "0 9 * * *"), def("b-task", "0 9 * * *"), def("c-task", "0 9 * * *"), def("d-task", "0 9 * * *")],
    {
      recent: [
        run("a-task", "failed", "2026-12-17T15:00:00Z"),
        run("b-task", "failed", "2026-12-17T16:00:00Z"),
        run("c-task", "completed", "2026-12-17T16:10:00Z"),
        run("d-task", "completed", "2026-12-16T10:00:00Z"),
      ],
      stats: [stats("a-task", { consecutive_failures: 2 }), stats("b-task", { consecutive_failures: 1 })],
    },
    AT,
  );

  const alerts = [
    alert(1, "a-task", "2026-12-17T15:05:00Z"), // task already listed as failing
    alert(2, "c-task", "2026-12-17T15:20:00Z", "duration"), // recovered after the alert
    alert(3, "d-task", "2026-12-17T09:00:00Z", "failure_rate"), // newer alert comes first
    alert(4, "ghost-task", "2026-12-17T08:00:00Z"), // not in catalog
    alert(5, "b-task", "2026-12-10T08:00:00Z", "consecutive_failures", "2026-12-11T08:00:00Z"), // resolved: ignored
  ];
  const jobs = [
    failed("emails", "email.password-reset", "cap", "2026-12-16T22:14:00Z", 1),
    failed("notifications", "send-to-user", "token", "2026-12-17T09:47:00Z", 2),
  ];

  const items = buildAttention({ tasks, alerts, failedJobs: jobs });

  it("orders tasks, then alerts, then failed jobs", () => {
    expect(items.map((i) => i.kind)).toEqual(["task", "task", "alert", "alert", "alert", "jobs", "jobs"]);
  });

  it("puts the newest first inside each kind", () => {
    expect(items.filter((i) => i.kind === "task").map((i) => i.kind === "task" && i.task.name)).toEqual(["b-task", "a-task"]);
    expect(items.filter((i) => i.kind === "alert").map((i) => i.kind === "alert" && i.alert.id)).toEqual([2, 3, 4]);
    expect(items.filter((i) => i.kind === "jobs").map((i) => i.kind === "jobs" && i.group.queue)).toEqual(["notifications", "emails"]);
  });

  it("does not repeat a failing task as an alert, and attaches its open alert to the task", () => {
    expect(items.some((i) => i.kind === "alert" && i.alert.job_name === "a-task")).toBe(false);
    const a = items.find((i) => i.kind === "task" && i.task.name === "a-task");
    expect(a?.kind === "task" && a.alert?.id).toBe(1);
  });

  it("notes when the task ran fine after the alert, and keeps alerts of unknown tasks", () => {
    const recovered = items.find((i) => i.kind === "alert" && i.alert.id === 2);
    expect(recovered?.kind === "alert" && recovered.recoveredAt).toBe("2026-12-17T16:10:00Z");
    const older = items.find((i) => i.kind === "alert" && i.alert.id === 3);
    expect(older?.kind === "alert" && older.recoveredAt).toBeNull();
    const ghost = items.find((i) => i.kind === "alert" && i.alert.id === 4);
    expect(ghost?.kind === "alert" && ghost.task).toBeNull();
  });

  it("groups open alerts by task + condition: one item, newest alert first, all ids kept", () => {
    const grouped = buildAttention({
      tasks: [],
      alerts: [
        alert(10, "b-task", "2026-05-04T08:00:00Z", "failure_rate"),
        alert(12, "b-task", "2026-12-17T08:00:00Z", "failure_rate"),
        alert(11, "b-task", "2026-11-01T08:00:00Z", "failure_rate"),
        alert(13, "b-task", "2026-12-17T07:00:00Z", "consecutive_failures"),
        alert(14, "b-task", "2026-12-01T07:00:00Z", "failure_rate", "2026-12-02T00:00:00Z"), // resolved: ignored
      ],
      failedJobs: [],
    });
    const items = grouped.filter((i) => i.kind === "alert");
    expect(items).toHaveLength(2);
    const rate = items[0];
    expect(rate?.kind === "alert" && rate.alert.id).toBe(12);
    expect(rate?.kind === "alert" && rate.alerts.map((a) => a.id)).toEqual([12, 11, 10]);
    expect(rate?.kind === "alert" && rate.firstAt).toBe("2026-05-04T08:00:00Z");
    expect(rate?.at).toBe("2026-12-17T08:00:00Z");
    expect(items[1]?.kind === "alert" && items[1].alerts).toHaveLength(1);
    // the header counts alerts, not groups
    expect(buildFinding({ attention: grouped, queues: [], complete: true })).toMatchObject({
      parts: [{ kind: "alerts", count: 4 }],
    });
  });

  it("is empty when nothing fails", () => {
    expect(buildAttention({ tasks: [], alerts: [], failedJobs: [] })).toEqual([]);
  });
});

describe("buildFinding", () => {
  const tasks = buildTaskRows([def("a-task", "0 9 * * *")], { recent: [run("a-task", "failed", "2026-12-17T15:00:00Z")], stats: [stats("a-task", { consecutive_failures: 3 })] }, AT);

  it("is calm only when everything loaded and nothing fails", () => {
    expect(buildFinding({ attention: [], queues: [{ failed: 0 }], complete: true })).toEqual({ kind: "calm" });
    expect(buildFinding({ attention: [], queues: [], complete: false })).toBeNull();
  });

  it("counts failing tasks, failed jobs per queue and open alerts, and names the latest failing task", () => {
    const attention = buildAttention({
      tasks,
      alerts: [alert(9, "ghost", "2026-12-17T08:00:00Z")],
      failedJobs: [failed("emails", "x", "r", "2026-12-17T08:00:00Z")],
    });
    expect(buildFinding({ attention, queues: [{ failed: 4 }, { failed: 2 }, { failed: 0 }], complete: true })).toEqual({
      kind: "issues",
      parts: [
        { kind: "tasks", count: 1 },
        { kind: "jobs", count: 6, queues: 2 },
        { kind: "alerts", count: 1 },
      ],
      headTask: { name: "a-task", streak: 3, at: "2026-12-17T15:00:00Z" },
    });
  });

  it("still reports what it found when a block failed to load", () => {
    const attention = buildAttention({ tasks, alerts: [], failedJobs: [] });
    const finding = buildFinding({ attention, queues: [], complete: false });
    expect(finding?.kind).toBe("issues");
  });

  it("has no head task when only jobs fail", () => {
    const finding = buildFinding({ attention: [], queues: [{ failed: 1 }], complete: true });
    expect(finding).toEqual({ kind: "issues", parts: [{ kind: "jobs", count: 1, queues: 1 }], headTask: null });
  });
});

describe("describeAlert", () => {
  it("reads the figures out of the backend's English detail", () => {
    expect(describeAlert({ condition: "consecutive_failures", details: { conditionDetail: "3 consecutive failures (threshold: 3)" } })).toEqual({
      condition: "consecutive_failures",
      count: 3,
    });
    expect(describeAlert({ condition: "duration", details: { conditionDetail: "Last run took 432000 ms (threshold: 300000 ms)" } })).toEqual({
      condition: "duration",
      tookMs: 432000,
      limitMs: 300000,
    });
    expect(
      describeAlert({
        condition: "failure_rate",
        details: { conditionDetail: "60% failure rate over last 24 h (3/5 runs failed; threshold: 50%)" },
      }),
    ).toEqual({ condition: "failure_rate", failed: 3, total: 5 });
  });

  it("keeps the condition when the text cannot be read", () => {
    expect(describeAlert({ condition: "duration", details: null })).toEqual({ condition: "duration", tookMs: null, limitMs: null });
    expect(describeAlert({ condition: "consecutive_failures", details: { conditionDetail: 5 } })).toEqual({
      condition: "consecutive_failures",
      count: null,
    });
    expect(describeAlert({ condition: "something_new", details: null })).toEqual({ condition: "unknown" });
  });
});

describe("shortenReason and reasonKey", () => {
  const long =
    'Invalid `this.prisma.user_fcm_tokens.findMany` invocation in 937 Invalid input value: invalid input syntax for type uuid: "system" and more words to pass the limit';

  it("keeps a short reason as it is", () => {
    expect(shortenReason("Tope diario de correos.")).toBe("Tope diario de correos.");
  });

  it("cuts at the first sentence", () => {
    expect(shortenReason("Primera frase. Segunda frase con más detalle.")).toBe("Primera frase.");
    expect(shortenReason("Falló en `a.b.c` y no pasó\nsegunda línea")).toBe("Falló en `a.b.c` y no pasó segunda línea");
  });

  it("cuts a long sentence at 120 characters with an ellipsis", () => {
    const out = shortenReason(long);
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(121);
    expect(out.startsWith("Invalid `this.prisma.user_fcm_tokens.findMany` invocation in 937")).toBe(true);
  });

  it("reads digits as one placeholder so the same error at another line is one reason", () => {
    expect(reasonKey("invocation in 937 and 12")).toBe("invocation in # and #");
    expect(reasonKey(null)).toBe("");
  });
});
