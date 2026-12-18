import { describe, expect, it } from "vitest";
import { describeSchedule, scheduleGroup, zoneOffsetMinutes } from "./cron-schedule";

// Fixed instant: Mexico City is UTC-6 all year since 2022.
const AT = new Date("2026-12-17T16:42:00Z");
const describe24 = (schedule: string, tz: string | null | undefined) => describeSchedule(schedule, tz, { at: AT });

/** The 25 real `@Cron` expressions of the backend registry, with the zone each one declares. */
const REAL: [job: string, schedule: string, tz: string | null, expected: ReturnType<typeof describeSchedule>][] = [
  ["activities-reminder", "*/15 * * * *", "UTC", { kind: "everyMinutes", minutes: 15 }],
  ["investiture-authorization-reminders", "*/15 * * * *", "UTC", { kind: "everyMinutes", minutes: 15 }],
  ["investiture-achievement-intent", "*/5 * * * *", "UTC", { kind: "everyMinutes", minutes: 5 }],
  ["cron-alert-check", "5,20,35,50 * * * *", null, { kind: "everyMinutes", minutes: 15 }],
  ["membership-requests-expiry", "3 * * * *", "UTC", { kind: "everyHour" }],
  ["insurance-deadline-reminder", "0 * * * *", "UTC", { kind: "everyHour" }],
  ["cleanup-expired-records", "0 */6 * * *", "UTC", { kind: "everyHours", hours: 6 }],
  ["family-age-transitions", "0 14 * * *", "UTC", { kind: "daily", time: "08:00" }],
  ["monthly-reports-reminders", "0 9 * * *", "America/Mexico_City", { kind: "daily", time: "09:00" }],
  ["monthly-reports-auto-generate", "0 23 * * *", "UTC", { kind: "daily", time: "17:00" }],
  ["rankings-recalculate", "0 2 * * *", "UTC", { kind: "daily", time: "20:00" }],
  ["fcm-tokens-cleanup", "0 3 * * *", "UTC", { kind: "daily", time: "21:00" }],
  ["quarterly-reports-auto-generate", "0 3 * * *", "UTC", { kind: "daily", time: "21:00" }],
  ["annual-reports-auto-generate", "30 3 * * *", "UTC", { kind: "daily", time: "21:30" }],
  ["data-export-cleanup", "0 4 * * *", "UTC", { kind: "daily", time: "22:00" }],
  ["dependent-profiles-purge", "20 4 * * *", "UTC", { kind: "daily", time: "22:20" }],
  ["audit-logs-retention", "30 3 * * *", "America/Mexico_City", { kind: "daily", time: "03:30" }],
  ["pending-teen-guardian", "40 4 * * *", "UTC", { kind: "daily", time: "22:40" }],
  ["ecclesiastical-year-close", "0 0 * * *", "America/Mexico_City", { kind: "daily", time: "00:00" }],
  ["ecclesiastical-year-cut", "5 6 * * *", "UTC", { kind: "daily", time: "00:05" }],
  ["family-majority-release", "30 9 * * *", "UTC", { kind: "daily", time: "03:30" }],
  // 03:00 UTC on Sunday is 21:00 on Saturday in Mexico City: the weekday moves with the zone.
  ["fcm-tokens-stale-cleanup", "0 3 * * 0", null, { kind: "weekly", days: [6], time: "21:00" }],
  ["finance-month-end-reminder", "0 10 25 * *", "America/Mexico_City", { kind: "monthly", days: [25], time: "10:00" }],
  ["finance-period-closing", "0 0 1 * *", "America/Mexico_City", { kind: "monthly", days: [1], time: "00:00" }],
  ["member-of-month-auto-evaluate", "5 0 1-3 * *", "America/Mexico_City", { kind: "monthly", days: [1, 2, 3], time: "00:05" }],
];

describe("describeSchedule: the 25 real expressions", () => {
  it("covers 25 jobs", () => {
    expect(REAL).toHaveLength(25);
    expect(new Set(REAL.map(([job]) => job)).size).toBe(25);
  });

  it.each(REAL)("%s (%s, %s)", (_job, schedule, tz, expected) => {
    expect(describe24(schedule, tz)).toEqual(expected);
  });

  it("never falls back to custom for a real expression", () => {
    for (const [, schedule, tz] of REAL) expect(describe24(schedule, tz).kind).not.toBe("custom");
  });
});

describe("describeSchedule: other shapes", () => {
  it("reads a yearly date and weekday lists", () => {
    expect(describe24("0 8 1 1 *", "America/Mexico_City")).toEqual({ kind: "yearly", month: 1, day: 1, time: "08:00" });
    expect(describe24("30 12 * * 1,3,5", "America/Mexico_City")).toEqual({ kind: "weekly", days: [1, 3, 5], time: "12:30" });
    expect(describe24("0 8 * * 7", "America/Mexico_City")).toEqual({ kind: "weekly", days: [0], time: "08:00" });
  });

  it("treats a missing zone as server time (UTC)", () => {
    expect(describe24("0 14 * * *", null)).toEqual({ kind: "daily", time: "08:00" });
    expect(describe24("0 14 * * *", undefined)).toEqual({ kind: "daily", time: "08:00" });
  });

  it("falls back to custom for anything it does not recognise", () => {
    expect(describe24("", null).kind).toBe("custom");
    expect(describe24("* * * *", null).kind).toBe("custom");
    expect(describe24("0 0 L * *", null).kind).toBe("custom");
    expect(describe24("1,2,4 * * * *", null).kind).toBe("custom");
    expect(describe24("0 8,10 * * *", "UTC").kind).toBe("custom");
    expect(describe24("61 * * * *", "UTC").kind).toBe("custom");
    // A day of the month that would move with the zone depends on the month length.
    expect(describe24("0 3 5 * *", "UTC").kind).toBe("custom");
  });
});

describe("scheduleGroup / zoneOffsetMinutes", () => {
  it("groups by how often a job runs", () => {
    expect(scheduleGroup({ kind: "everyMinutes", minutes: 5 })).toBe("frequent");
    expect(scheduleGroup({ kind: "everyHour" })).toBe("frequent");
    expect(scheduleGroup({ kind: "everyHours", hours: 6 })).toBe("frequent");
    expect(scheduleGroup({ kind: "daily", time: "08:00" })).toBe("daily");
    expect(scheduleGroup({ kind: "weekly", days: [0], time: "08:00" })).toBe("weekly");
    expect(scheduleGroup({ kind: "monthly", days: [1], time: "08:00" })).toBe("monthly");
    expect(scheduleGroup({ kind: "yearly", month: 1, day: 1, time: "08:00" })).toBe("yearly");
    expect(scheduleGroup({ kind: "custom" })).toBe("other");
  });

  it("measures zone offsets", () => {
    expect(zoneOffsetMinutes("UTC", AT)).toBe(0);
    expect(zoneOffsetMinutes("America/Mexico_City", AT)).toBe(-360);
  });
});
