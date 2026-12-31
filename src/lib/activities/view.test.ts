import { describe, expect, it } from "vitest";
import { activityPhase, formatDateLabel, formatDayLabel, formatLongDayLabel, formatRangeLabel, todayKey } from "./view";
import type { Activity } from "@/lib/api/activities";

function activity(partial: Partial<Activity>): Activity {
  return {
    activity_id: 1,
    name: "Clase de nudos",
    club_id: 1,
    club_type_id: 2,
    club_section_id: 3,
    lat: 0,
    long: 0,
    activity_place: "",
    activity_type_id: 1,
    active: true,
    ...partial,
  };
}

describe("todayKey", () => {
  it("reads the calendar date in the panel zone, not in UTC", () => {
    // 03:00 UTC on the 25th is still the 24th in Mexico City.
    expect(todayKey(new Date("2026-11-25T03:00:00Z"))).toBe("2026-11-24");
    expect(todayKey(new Date("2026-11-25T18:00:00Z"))).toBe("2026-11-25");
  });
});

describe("activityPhase", () => {
  const today = "2026-11-24";

  it("mutes what already happened", () => {
    expect(activityPhase(activity({ activity_date: "2026-11-23" }), today)).toBe("past");
  });

  it("marks today and keeps a multi-day activity current until its last day", () => {
    expect(activityPhase(activity({ activity_date: "2026-11-24" }), today)).toBe("today");
    expect(
      activityPhase(activity({ activity_date: "2026-11-22", activity_end_date: "2026-11-24" }), today),
    ).toBe("today");
    expect(
      activityPhase(activity({ activity_date: "2026-11-20", activity_end_date: "2026-11-22" }), today),
    ).toBe("past");
  });

  it("treats future and undated activities as upcoming", () => {
    expect(activityPhase(activity({ activity_date: "2026-11-25" }), today)).toBe("upcoming");
    expect(activityPhase(activity({ activity_date: null }), today)).toBe("upcoming");
  });
});

describe("formatDayLabel", () => {
  it("names the day in the panel language", () => {
    expect(formatDayLabel("2026-11-24", "es")).toMatch(/^mar 24/);
    expect(formatDayLabel("2026-11-24", "en")).toMatch(/Tue/);
  });

  it("drops the «de» of the long Spanish form", () => {
    expect(formatDayLabel("2026-10-10", "es")).toBe("sáb 10 oct");
  });
});

describe("formatLongDayLabel / formatRangeLabel", () => {
  it("reads «sábado 28 nov 2026»", () => {
    expect(formatLongDayLabel("2026-11-28", "es")).toBe("sábado 28 nov 2026");
    expect(formatDateLabel("2026-12-12", "es")).toBe("12 dic 2026");
  });

  it("joins a span inside one month and across months", () => {
    expect(formatRangeLabel("2026-12-04", "2026-12-07", "es")).toBe("4–7 dic");
    expect(formatRangeLabel("2026-11-28", "2026-12-02", "es")).toBe("28 nov – 2 dic");
    expect(formatRangeLabel("2026-12-04", "2026-12-07", "es", true)).toBe("4–7 dic 2026");
    expect(formatRangeLabel("2026-12-04", "2026-12-07", "en")).toBe("Dec 4–7");
  });
});
