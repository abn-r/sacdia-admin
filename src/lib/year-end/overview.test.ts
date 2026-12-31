import { describe, expect, it } from "vitest";
import type { YearEndStep } from "@/lib/api/year-end";
import {
  blockerHref,
  closeMonthTotal,
  closingMoments,
  closingMonth,
  closureHealth,
  dayAfter,
  stepCount,
  zonedMoment,
} from "./overview";

const step = (overrides: Partial<YearEndStep>): YearEndStep => ({
  key: "monthly_reports",
  status: "done",
  attempts: 1,
  counts: {},
  failures: [],
  finished_at: null,
  ...overrides,
});

describe("year-end overview model", () => {
  it("reads closes_at in Mexico time: the last minute of the year and the start of the run", () => {
    expect(zonedMoment("2027-01-01T06:00:00.000Z")).toEqual({ date: "2027-01-01", time: "00:00" });
    expect(closingMoments("2027-01-01T06:00:00.000Z")).toEqual({
      lastMinute: { date: "2026-12-31", time: "23:59" },
      start: { date: "2027-01-01", time: "00:00" },
    });
  });

  it("works for a year that ends in September", () => {
    expect(closingMoments("2026-10-01T06:00:00.000Z")?.lastMinute).toEqual({ date: "2026-09-30", time: "23:59" });
    expect(closingMonth({ end_date: "2026-09-30" })).toEqual({ year: 2026, month: 9 });
  });

  it("returns null for missing or broken instants", () => {
    expect(zonedMoment(null)).toBeNull();
    expect(closingMoments("not a date")).toBeNull();
  });

  it("finds the day after, across months and leap years", () => {
    expect(dayAfter("2026-12-31")).toBe("2027-01-01");
    expect(dayAfter("2028-02-28")).toBe("2028-02-29");
    expect(dayAfter("")).toBeNull();
  });

  it("adds every closing-month report the system delivers", () => {
    expect(
      closeMonthTotal({ close_month_reports: { with_data: 4, without_data: 2, not_opened: 3, generated: 1 } }),
    ).toBe(10);
  });

  it("links monthly blockers to Reportes «Por atender» and the rest to their queue", () => {
    const closing = { year: 2026, month: 12 };
    expect(blockerHref("not_opened", closing)).toBe("/dashboard/reports?period=2026-12&view=attention");
    expect(blockerHref("no_data", closing)).toBe("/dashboard/reports?period=2026-12&view=attention");
    expect(blockerHref("late", closing)).toBe("/dashboard/reports?view=attention");
    expect(blockerHref("folders", closing)).toBe("/dashboard/clubs/evidence-folders");
    expect(blockerHref("investitures", closing)).toBe("/dashboard/investiture-requests");
    expect(blockerHref("enrollments", closing)).toBe("/dashboard/club-enrollments");
  });

  it("sums failures and retries over the steps", () => {
    const health = closureHealth({
      steps: [
        step({ attempts: 3, failures: [{ ref: "club 4", reason: "timeout" }] }),
        step({ key: "notices", attempts: 1 }),
        step({ key: "commit", attempts: 2, failures: [{ ref: "a", reason: "x" }, { ref: "b", reason: "y" }] }),
      ],
    });
    expect(health).toEqual({ failures: 3, retries: 3 });
  });

  it("reads a step count, zero when missing or not a number", () => {
    const s = step({ counts: { created: 12, odd: "x" as unknown as number } });
    expect(stepCount(s, "created")).toBe(12);
    expect(stepCount(s, "odd")).toBe(0);
    expect(stepCount(undefined, "created")).toBe(0);
  });
});
