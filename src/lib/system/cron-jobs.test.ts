import { describe, it, expect } from "vitest";
import enMessages from "../../../messages/en.json";
import esMessages from "../../../messages/es.json";
import frMessages from "../../../messages/fr.json";
import ptMessages from "../../../messages/pt-BR.json";
import {
  CRON_JOBS,
  CRON_JOBS_WITHOUT_RUN_LOG,
  CRON_JOB_NAMES,
  cronJobDeletes,
  cronJobHasNoRunLog,
  cronJobNotifies,
  cronJobQueued,
  getCronJobKey,
} from "./cron-jobs";
import { JOB_NAME_KEYS, QUEUE_KEYS, QUEUE_NAMES, getJobNameKey, getQueueKey } from "./system-queues";

const locales = {
  en: enMessages.admin.system,
  es: esMessages.admin.system,
  fr: frMessages.admin.system,
  "pt-BR": ptMessages.admin.system,
};

describe("cron-jobs", () => {
  it("knows all 25 scheduled jobs, each with its own text", () => {
    expect(CRON_JOB_NAMES).toHaveLength(25);
    expect(new Set(Object.values(CRON_JOBS).map((j) => j.key)).size).toBe(25);
  });

  it("includes the three jobs that had no Spanish label", () => {
    expect(getCronJobKey("finance-month-end-reminder")).toBe("financeMonthEndReminder");
    expect(getCronJobKey("insurance-deadline-reminder")).toBe("insuranceDeadlineReminder");
    expect(getCronJobKey("ecclesiastical-year-close")).toBe("ecclesiasticalYearClose");
  });

  it("resolves a key for known jobs and undefined for unknown ones", () => {
    expect(getCronJobKey("dependent-profiles-purge")).toBe("dependentProfilesPurge");
    expect(getCronJobKey("brand-new-job")).toBeUndefined();
    expect(getCronJobKey("toString")).toBeUndefined();
    expect(cronJobNotifies("brand-new-job")).toBe(false);
  });

  it("flags the 11 jobs that send notices and the 3 that delete data", () => {
    expect(CRON_JOB_NAMES.filter(cronJobNotifies)).toHaveLength(11);
    expect(cronJobDeletes("audit-logs-retention")).toBe(true);
    expect(CRON_JOB_NAMES.filter(cronJobDeletes).sort()).toEqual([
      "audit-logs-retention",
      "data-export-cleanup",
      "dependent-profiles-purge",
    ]);
    expect(CRON_JOB_NAMES.filter(cronJobQueued)).toHaveLength(6);
  });

  it.each(Object.entries(locales))("has a label and a description for every job in %s", (_locale, system) => {
    const jobs = system.cronJob as unknown as Record<string, { label: string; description: string }>;
    for (const { key } of Object.values(CRON_JOBS)) {
      expect(jobs[key]?.label, key).toBeTruthy();
      expect(jobs[key]?.description, key).toBeTruthy();
    }
  });
});

describe("system-queues", () => {
  it("lists the six queues in the API order", () => {
    expect(QUEUE_NAMES).toEqual([
      "notifications",
      "emails",
      "achievements",
      "background-jobs",
      "master-honors",
      "certificate-import-ocr",
    ]);
    expect(getQueueKey("emails")).toBe("emails");
    expect(getQueueKey("nope")).toBeUndefined();
    expect(getQueueKey("toString")).toBeUndefined();
  });

  it("maps technical job names and falls back for unknown ones", () => {
    expect(getJobNameKey("data-export.generate")).toBe("dataExportGenerate");
    expect(getJobNameKey("read")).toBe("certificateRead");
    expect(getJobNameKey("something-new")).toBeUndefined();
    expect(getJobNameKey("constructor")).toBeUndefined();
  });

  it.each(Object.entries(locales))("has queue and job-name texts in %s", (_locale, system) => {
    const queues = system.queues as unknown as Record<string, Record<string, string>>;
    for (const key of Object.values(QUEUE_KEYS)) {
      for (const field of ["label", "what", "keep", "noun"]) {
        expect(queues[key]?.[field], `${key}.${field}`).toBeTruthy();
      }
    }
    const names = system.jobNames as unknown as Record<string, string>;
    for (const key of Object.values(JOB_NAME_KEYS)) expect(names[key], key).toBeTruthy();
  });
});

describe("jobs that never write a run row", () => {
  it("lists the two the backend registers but does not track", () => {
    expect([...CRON_JOBS_WITHOUT_RUN_LOG].sort()).toEqual(["cron-alert-check", "investiture-achievement-intent"]);
    for (const name of CRON_JOBS_WITHOUT_RUN_LOG) expect(CRON_JOB_NAMES).toContain(name);
  });

  it("tells them apart from jobs that simply have not run", () => {
    expect(cronJobHasNoRunLog("cron-alert-check")).toBe(true);
    expect(cronJobHasNoRunLog("investiture-achievement-intent")).toBe(true);
    expect(cronJobHasNoRunLog("activities-reminder")).toBe(false);
    expect(cronJobHasNoRunLog("something-new")).toBe(false);
  });
});
