import { describe, expect, it } from "vitest";

import {
  civilDay,
  daysBetween,
  isOpenToday,
  todayCivil,
  windowDraftError,
  windowPhase,
  windowTransition,
  yearBar,
} from "./window-state";

describe("windowPhase", () => {
  it("says before, open (with the days left) and after", () => {
    expect(windowPhase("2027-04-05", "2027-06-26", "2026-12-18")).toEqual({ kind: "before", opensIn: 108 });
    expect(windowPhase("2026-10-01", "2026-12-20", "2026-12-18")).toEqual({ kind: "open", daysLeft: 2 });
    expect(windowPhase("2026-10-01", "2026-12-20", "2026-12-20")).toEqual({ kind: "open", daysLeft: 0 });
    expect(windowPhase("2026-10-01", "2026-12-20", "2026-12-21")).toEqual({ kind: "after" });
    expect(windowPhase(null, "2026-12-20", "2026-12-18")).toEqual({ kind: "unset" });
  });
});

describe("windowTransition", () => {
  const today = "2026-12-18";
  it("detects a save that opens or closes the window today", () => {
    const closed = { start: "2027-04-05", end: "2027-06-26" };
    expect(windowTransition(closed, { start: "2026-12-01", end: "2027-01-10" }, today)).toBe("opens");
    const open = { start: "2026-10-01", end: "2026-12-20" };
    expect(windowTransition(open, { start: "2026-10-01", end: "2026-12-10" }, today)).toBe("closes");
  });

  it("is null when the state today does not change", () => {
    const open = { start: "2026-10-01", end: "2026-12-20" };
    expect(windowTransition(open, { start: "2026-09-01", end: "2026-12-31" }, today)).toBeNull();
    const closed = { start: "2027-04-05", end: "2027-06-26" };
    expect(windowTransition(closed, { start: "2027-05-01", end: "2027-06-01" }, today)).toBeNull();
    expect(isOpenToday(null, null, today)).toBe(false);
  });
});

describe("yearBar", () => {
  const year = { start: "2026-09-01", end: "2027-08-31" };
  it("places the window and today in percent of the year", () => {
    const bar = yearBar(year, { start: "2026-09-01", end: "2027-08-31" }, "2026-09-01");
    expect(bar.windowLeft).toBe(0);
    expect(Math.round(bar.windowWidth)).toBe(100);
    expect(bar.todayLeft).toBe(0);
  });

  it("hides today outside the year and clamps the window", () => {
    expect(yearBar(year, null, "2028-01-01").todayLeft).toBeNull();
    const bar = yearBar(year, { start: "2026-01-01", end: "2026-10-01" }, "2026-12-18");
    expect(bar.windowLeft).toBe(0);
    expect(bar.windowWidth).toBeGreaterThanOrEqual(1);
  });
});

describe("windowDraftError", () => {
  const year = { start: "2026-09-01", end: "2027-08-31" };
  it("validates dates against the year", () => {
    expect(windowDraftError({ start: "", end: "2026-10-01" }, year)).toBe("required");
    expect(windowDraftError({ start: "2026-08-01", end: "2026-10-01" }, year)).toBe("outsideYear");
    expect(windowDraftError({ start: "2026-11-01", end: "2026-10-01" }, year)).toBe("startAfterEnd");
    expect(windowDraftError({ start: "2026-10-01", end: "2026-12-20" }, year)).toBeNull();
  });
});

describe("helpers", () => {
  it("reads the civil part of a date", () => {
    expect(civilDay("2026-10-01T00:00:00.000Z")).toBe("2026-10-01");
    expect(civilDay("nope")).toBeNull();
    expect(civilDay(null)).toBeNull();
  });

  it("counts days and formats today in the display zone", () => {
    expect(daysBetween("2026-12-18", "2026-12-20")).toBe(2);
    expect(todayCivil(new Date("2026-12-18T20:00:00Z"))).toBe("2026-12-18");
    // 03:00 UTC is still the previous evening in Mexico City.
    expect(todayCivil(new Date("2026-12-19T03:00:00Z"))).toBe("2026-12-18");
  });
});
