/**
 * Scheduled (cron) jobs known to the admin: the one typed source for the
 * Sistema screen (table, sheets, history filter). Each job maps to a message
 * key under `admin.system.cronJob.<key>` (`label` + `description`) and carries
 * the two flags that change how a manual run is confirmed. Jobs missing here
 * (added in the backend later) fall back to the backend description / the raw
 * name, and are treated as plain jobs.
 */
export type CronJobMeta = {
  /** `admin.system.cronJob.<key>.label` / `.description`. */
  key: string;
  /** Running it sends real notices or e-mails to people. */
  notifies?: true;
  /** Running it deletes data for good. */
  deletes?: true;
  /** The handler hands the work to the background-jobs queue; the worker finishes it. */
  queued?: true;
};

export const CRON_JOBS = {
  "activities-reminder": { key: "activitiesReminder", notifies: true },
  "investiture-authorization-reminders": { key: "investitureAuthReminders", notifies: true },
  "investiture-achievement-intent": { key: "investitureAchievementIntent" },
  "cron-alert-check": { key: "cronAlertCheck", notifies: true },
  "membership-requests-expiry": { key: "membershipExpiry" },
  "insurance-deadline-reminder": { key: "insuranceDeadlineReminder", notifies: true, queued: true },
  "cleanup-expired-records": { key: "cleanupExpired" },
  "family-age-transitions": { key: "familyAgeTransitions", notifies: true },
  "monthly-reports-reminders": { key: "monthlyReportsReminders", notifies: true },
  "monthly-reports-auto-generate": { key: "monthlyReports", queued: true },
  "rankings-recalculate": { key: "annualProgress", queued: true },
  "fcm-tokens-cleanup": { key: "fcmCleanup" },
  "quarterly-reports-auto-generate": { key: "quarterlyReports" },
  "annual-reports-auto-generate": { key: "annualReports" },
  "data-export-cleanup": { key: "dataExportCleanup", deletes: true },
  "dependent-profiles-purge": { key: "dependentProfilesPurge", deletes: true },
  "audit-logs-retention": { key: "auditLogsRetention", deletes: true, queued: true },
  "pending-teen-guardian": { key: "pendingTeenGuardian", notifies: true },
  "ecclesiastical-year-close": { key: "ecclesiasticalYearClose" },
  "ecclesiastical-year-cut": { key: "ecclesiasticalYearCut", notifies: true },
  "family-majority-release": { key: "familyMajorityRelease", notifies: true },
  "fcm-tokens-stale-cleanup": { key: "fcmStaleCleanup" },
  "finance-month-end-reminder": { key: "financeMonthEndReminder", notifies: true, queued: true },
  "finance-period-closing": { key: "financePeriod", queued: true },
  "member-of-month-auto-evaluate": { key: "memberOfMonth", notifies: true },
} as const satisfies Record<string, CronJobMeta>;

export type CronJobName = keyof typeof CRON_JOBS;
export type CronJobKey = (typeof CRON_JOBS)[CronJobName]["key"];

export const CRON_JOB_NAMES = Object.keys(CRON_JOBS) as CronJobName[];

/** Special confirmation text: running it again repeats a month-long side effect. */
export const MEMBER_OF_MONTH_JOB: CronJobName = "member-of-month-auto-evaluate";

export function getCronJobMeta(jobName: string): CronJobMeta | undefined {
  return Object.hasOwn(CRON_JOBS, jobName) ? CRON_JOBS[jobName as CronJobName] : undefined;
}

/** Message key of a job (`admin.system.cronJob.<key>`), or undefined for an unknown job. */
export function getCronJobKey(jobName: string): CronJobKey | undefined {
  return Object.hasOwn(CRON_JOBS, jobName) ? CRON_JOBS[jobName as CronJobName].key : undefined;
}

export function cronJobNotifies(jobName: string): boolean {
  return getCronJobMeta(jobName)?.notifies === true;
}

export function cronJobQueued(jobName: string): boolean {
  return getCronJobMeta(jobName)?.queued === true;
}

export function cronJobDeletes(jobName: string): boolean {
  return getCronJobMeta(jobName)?.deletes === true;
}

/**
 * Jobs the backend registers but deliberately never tracks in `cron_run_log`:
 * they have no runs to show, which is different from «never ran».
 */
export const CRON_JOBS_WITHOUT_RUN_LOG: readonly string[] = [
  "cron-alert-check",
  "investiture-achievement-intent",
];

export function cronJobHasNoRunLog(jobName: string): boolean {
  return CRON_JOBS_WITHOUT_RUN_LOG.includes(jobName);
}
