import { describe, expect, it } from "vitest";

import {
  defaultMonthlyPeriod,
  formatPeriodParam,
  monthTitle,
  parsePeriodParam,
  periodOfKind,
  quarterLabel,
  quarterMonths,
  stepPeriod,
  yearSpan,
} from "./period";

const calendarYear = { id: 3, start_date: "2026-01-01", end_date: "2026-12-31" };
const splitYear = { id: 4, start_date: "2026-10-01", end_date: "2027-09-30" };
const previousYear = { id: 2, start_date: "2025-01-01", end_date: "2025-12-31" };
const NOW = new Date("2026-12-14T18:00:00Z");

describe("period params", () => {
  it("round-trips the three kinds", () => {
    expect(parsePeriodParam("monthly", "2026-11")).toEqual({ kind: "monthly", year: 2026, month: 11 });
    expect(parsePeriodParam("quarterly", "4-t2")).toEqual({ kind: "quarterly", yearId: 4, quarter: 2 });
    expect(parsePeriodParam("annual", "4")).toEqual({ kind: "annual", yearId: 4 });
    expect(formatPeriodParam({ kind: "monthly", year: 2026, month: 3 })).toBe("2026-03");
    expect(formatPeriodParam({ kind: "quarterly", yearId: 4, quarter: 2 })).toBe("4-t2");
  });

  it("rejects malformed values", () => {
    expect(parsePeriodParam("monthly", "2026-13")).toBeNull();
    expect(parsePeriodParam("quarterly", "4-t5")).toBeNull();
    expect(parsePeriodParam("annual", "abc")).toBeNull();
    expect(parsePeriodParam("monthly", undefined)).toBeNull();
  });

  it("defaults the monthly board to the previous month in Mexico time", () => {
    expect(defaultMonthlyPeriod(NOW)).toEqual({ kind: "monthly", year: 2026, month: 11 });
    expect(defaultMonthlyPeriod(new Date("2027-01-01T03:00:00Z"))).toEqual({
      kind: "monthly",
      year: 2026,
      month: 11,
    });
  });
});

describe("labels", () => {
  it("names a month with a capital", () => {
    expect(monthTitle(2026, 11, "es")).toBe("Noviembre 2026");
    expect(monthTitle(2026, 11, "en")).toBe("November 2026");
  });

  it("names quarters with their year and months", () => {
    expect(quarterLabel(calendarYear, 1, "es")).toBe("T1 2026 · ene – mar");
    expect(quarterLabel(splitYear, 1, "es")).toBe("T1 2026–2027 · oct – dic");
    expect(quarterLabel(splitYear, 2, "en")).toBe("Q2 2026–2027 · Jan – Mar");
    expect(quarterMonths(splitYear, 2)).toEqual([
      { year: 2027, month: 1 },
      { year: 2027, month: 2 },
      { year: 2027, month: 3 },
    ]);
    expect(yearSpan(calendarYear)).toBe("2026");
  });
});

describe("stepPeriod", () => {
  const years = [calendarYear, previousYear];

  it("stops at the current month and at the first year", () => {
    expect(stepPeriod({ kind: "monthly", year: 2026, month: 12 }, 1, years, NOW)).toBeNull();
    expect(stepPeriod({ kind: "monthly", year: 2026, month: 11 }, 1, years, NOW)).toEqual({
      kind: "monthly",
      year: 2026,
      month: 12,
    });
    expect(stepPeriod({ kind: "monthly", year: 2025, month: 1 }, -1, years, NOW)).toBeNull();
  });

  it("crosses years by quarter and skips quarters that have not started", () => {
    expect(stepPeriod({ kind: "quarterly", yearId: 3, quarter: 1 }, -1, years, NOW)).toEqual({
      kind: "quarterly",
      yearId: 2,
      quarter: 4,
    });
    expect(stepPeriod({ kind: "quarterly", yearId: 3, quarter: 4 }, 1, years, NOW)).toBeNull();
    expect(stepPeriod({ kind: "annual", yearId: 2 }, 1, years, NOW)).toEqual({ kind: "annual", yearId: 3 });
    expect(stepPeriod({ kind: "annual", yearId: 3 }, 1, [...years, splitYear], NOW)).toEqual({
      kind: "annual",
      yearId: 4,
    });
  });
});

describe("periodOfKind", () => {
  it("maps a month to its quarter and year, and back to the last cut month", () => {
    const years = [calendarYear];
    expect(periodOfKind({ kind: "monthly", year: 2026, month: 5 }, "quarterly", years, NOW)).toEqual({
      kind: "quarterly",
      yearId: 3,
      quarter: 2,
    });
    expect(periodOfKind({ kind: "quarterly", yearId: 3, quarter: 4 }, "monthly", years, NOW)).toEqual({
      kind: "monthly",
      year: 2026,
      month: 11,
    });
    expect(periodOfKind({ kind: "annual", yearId: 3 }, "quarterly", years, NOW)).toEqual({
      kind: "quarterly",
      yearId: 3,
      quarter: 4,
    });
  });
});
