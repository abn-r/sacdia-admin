import { describe, expect, it } from "vitest";
import { monthsBetween, periodMonthStates, quarterMonths } from "./period-months";

describe("quarterMonths", () => {
  it("returns the three calendar months of each quarter", () => {
    expect(quarterMonths(2026, 1)).toEqual([
      { year: 2026, month: 1 },
      { year: 2026, month: 2 },
      { year: 2026, month: 3 },
    ]);
    expect(quarterMonths(2026, 3).map((item) => item.month)).toEqual([7, 8, 9]);
    expect(quarterMonths(2026, 4).map((item) => item.month)).toEqual([10, 11, 12]);
  });
});

describe("monthsBetween", () => {
  it("lists every month from start to end inclusive", () => {
    const months = monthsBetween("2025-08-01", "2026-07-31");
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ year: 2025, month: 8 });
    expect(months[4]).toEqual({ year: 2025, month: 12 });
    expect(months[5]).toEqual({ year: 2026, month: 1 });
    expect(months.at(-1)).toEqual({ year: 2026, month: 7 });
  });

  it("wraps the year from February 2026 to January 2027", () => {
    const months = monthsBetween("2026-02-01", "2027-01-31");
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ year: 2026, month: 2 });
    expect(months[10]).toEqual({ year: 2026, month: 12 });
    expect(months[11]).toEqual({ year: 2027, month: 1 });
  });

  it("returns a single month when start and end share it", () => {
    expect(monthsBetween("2026-03-01", "2026-03-31")).toEqual([{ year: 2026, month: 3 }]);
  });

  it("returns an empty list for missing, malformed or reversed input", () => {
    expect(monthsBetween(null, "2026-07-31")).toEqual([]);
    expect(monthsBetween("2026-01-01", undefined)).toEqual([]);
    expect(monthsBetween("", "")).toEqual([]);
    expect(monthsBetween("garbage", "2026-07-31")).toEqual([]);
    expect(monthsBetween("2026-07-01", "2026-01-31")).toEqual([]);
  });
});

describe("periodMonthStates", () => {
  const months = quarterMonths(2026, 2); // Apr, May, Jun

  it("marks covered months as sent regardless of today", () => {
    const states = periodMonthStates(months, [{ year: 2026, month: 4 }], "2026-12-05");
    expect(states[0]).toMatchObject({ year: 2026, month: 4, state: "sent" });
  });

  it("marks past uncovered months as missing", () => {
    const states = periodMonthStates(months, [{ year: 2026, month: 4 }], "2026-12-05");
    expect(states.map((item) => item.state)).toEqual(["sent", "missing", "missing"]);
  });

  it("marks the current uncovered month as running and later ones as future", () => {
    const states = periodMonthStates(months, [{ year: 2026, month: 4 }], "2026-05-10");
    expect(states.map((item) => item.state)).toEqual(["sent", "running", "future"]);
  });

  it("treats null or undefined coverage as nothing sent", () => {
    expect(periodMonthStates(months, null, "2026-05-10").map((item) => item.state)).toEqual([
      "missing",
      "running",
      "future",
    ]);
    expect(periodMonthStates(months, undefined, "2026-01-01").map((item) => item.state)).toEqual([
      "future",
      "future",
      "future",
    ]);
  });

  it("compares across years", () => {
    const wrapped = monthsBetween("2026-11-01", "2027-02-28");
    const states = periodMonthStates(wrapped, [], "2027-01-15");
    expect(states.map((item) => item.state)).toEqual(["missing", "missing", "running", "future"]);
  });

  it("marks months outside months_applicable as notApplicable and treats null or empty as every month", () => {
    const q = quarterMonths(2026, 2);
    const applicable = [{ year: 2026, month: 5 }, { year: 2026, month: 6 }];

    expect(periodMonthStates(q, [{ year: 2026, month: 5 }], "2026-12-05", applicable).map((item) => item.state)).toEqual([
      "notApplicable",
      "sent",
      "missing",
    ]);
    expect(periodMonthStates(q, [], "2026-12-05", null).map((item) => item.state)).toEqual(["missing", "missing", "missing"]);
    expect(periodMonthStates(q, [], "2026-12-05", []).map((item) => item.state)).toEqual(["missing", "missing", "missing"]);
  });
});
