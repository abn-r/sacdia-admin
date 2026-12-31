import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/api/activities";
import {
  activityStatus,
  attendanceRate,
  boardStats,
  capRows,
  countStartingIn,
  filterRows,
  nextSort,
  NO_FILTERS,
  occursOn,
  rowsInMonth,
  rowsOfSections,
  sectionFigure,
  sortRows,
  upcomingOf,
} from "./board";

const TODAY = "2026-11-24";
const CONQ = 3;
const AVEN = 4;

function activity(id: number, partial: Partial<Activity> = {}): Activity {
  return {
    activity_id: id,
    name: `Actividad ${id}`,
    club_id: 1,
    club_type_id: 2,
    club_section_id: CONQ,
    section_ids: [CONQ],
    lat: 0,
    long: 0,
    activity_place: "Templo central",
    activity_type_id: 1,
    active: true,
    attendees: null,
    ...partial,
  };
}

function taken(id: number, date: string, present: number, expected: number | null, partial: Partial<Activity> = {}): Activity {
  return activity(id, {
    activity_date: date,
    attendees: [],
    section_attendance: [{ club_section_id: CONQ, present, expected }],
    ...partial,
  });
}

describe("activityStatus", () => {
  it("separates upcoming, today, missing and taken", () => {
    expect(activityStatus(activity(1, { activity_date: "2026-11-30" }), TODAY)).toBe("upcoming");
    expect(activityStatus(activity(2, { activity_date: TODAY }), TODAY)).toBe("today");
    expect(activityStatus(activity(3, { activity_date: "2026-11-01" }), TODAY)).toBe("missing");
    expect(activityStatus(taken(4, "2026-11-01", 10, 12), TODAY)).toBe("taken");
  });

  it("counts an empty roll as taken and a section without a roll as not", () => {
    expect(activityStatus(activity(5, { activity_date: "2026-11-01", attendees: [] }), TODAY)).toBe("taken");
    expect(
      activityStatus(
        activity(6, {
          activity_date: "2026-11-01",
          section_attendance: [{ club_section_id: CONQ, present: null, expected: null }],
        }),
        TODAY,
      ),
    ).toBe("missing");
  });
});

describe("figures", () => {
  it("reads the section's own count, and nothing without section_attendance", () => {
    expect(sectionFigure(taken(1, "2026-11-01", 10, 12), CONQ)).toEqual({ present: 10, expected: 12 });
    expect(sectionFigure(activity(2, { attendees: ["a", "b"] }), CONQ)).toEqual({ present: null, expected: null });
    expect(sectionFigure(activity(3), AVEN)).toEqual({ present: null, expected: null });
  });

  it("rates only rows with a known expected number", () => {
    expect(attendanceRate(taken(1, "2026-11-01", 9, 12), CONQ)).toBeCloseTo(0.75);
    expect(attendanceRate(taken(2, "2026-11-01", 9, null), CONQ)).toBeNull();
  });
});

describe("boardStats", () => {
  it("mirrors the mockup's stats()", () => {
    const rows = [
      taken(1, "2026-10-03", 9, 12),
      taken(2, "2026-10-10", 6, 12),
      activity(3, { activity_date: "2026-11-07" }),
      activity(4, { activity_date: TODAY }),
      activity(5, { activity_date: "2026-12-05" }),
    ];
    expect(boardStats(rows, CONQ, TODAY)).toEqual({
      total: 5,
      done: 4,
      upcoming: 1,
      taken: 2,
      missing: 1,
      average: 0.625,
      averaged: 2,
    });
  });

  it("leaves out of the mean a roll with nobody expected", () => {
    const stats = boardStats([taken(1, "2026-10-03", 0, 0), taken(2, "2026-10-10", 6, 12)], null, TODAY);
    expect(stats.average).toBe(0.5);
    expect(stats.averaged).toBe(1);
  });
});

describe("capRows", () => {
  it("keeps every missing and today row, then the newest past, then the upcoming", () => {
    const rows = [
      taken(1, "2026-10-01", 1, 2),
      taken(2, "2026-10-02", 1, 2),
      activity(3, { activity_date: "2026-10-03" }),
      taken(4, "2026-10-04", 1, 2),
      taken(5, "2026-10-05", 1, 2),
      taken(6, "2026-10-06", 1, 2),
      activity(7, { activity_date: TODAY }),
      activity(8, { activity_date: "2026-12-01" }),
    ];
    expect(capRows(rows, TODAY).map((row) => row.activity_id)).toEqual([2, 3, 4, 5, 6, 7]);
  });

  it("never hides a missing roll, even past the cap", () => {
    const rows = Array.from({ length: 8 }, (_, index) => activity(index + 1, { activity_date: `2026-10-0${index + 1}` }));
    expect(capRows(rows, TODAY)).toHaveLength(8);
  });
});

describe("scope and filters", () => {
  const joint = activity(9, { name: "Campamento de unión", section_ids: [CONQ, AVEN], activity_date: "2026-11-01" });

  it("keeps a joint activity in every participating section", () => {
    expect(rowsOfSections([joint, activity(1)], [AVEN]).map((row) => row.activity_id)).toEqual([9]);
  });

  it("searches without accents and filters by type and missing roll", () => {
    const rows = [joint, activity(2, { activity_type_id: 2, activity_date: "2026-12-01" })];
    expect(filterRows(rows, { ...NO_FILTERS, query: "union" }, TODAY)).toEqual([joint]);
    expect(filterRows(rows, { ...NO_FILTERS, typeId: 2 }, TODAY).map((row) => row.activity_id)).toEqual([2]);
    expect(filterRows(rows, { ...NO_FILTERS, missingOnly: true }, TODAY)).toEqual([joint]);
  });

  it("lists the next ones of a section, today included", () => {
    const rows = [activity(1, { activity_date: "2026-12-01" }), activity(2, { activity_date: TODAY }), activity(3, { activity_date: "2026-11-01" })];
    expect(upcomingOf(rows, CONQ, TODAY, 3).map((row) => row.activity_id)).toEqual([2, 1]);
  });
});

describe("sorting", () => {
  it("cycles like the mockup", () => {
    expect(nextSort(null, "fecha")).toEqual({ key: "fecha", dir: -1 });
    expect(nextSort({ key: "fecha", dir: -1 }, "fecha")).toBeNull();
    expect(nextSort(null, "nombre")).toEqual({ key: "nombre", dir: 1 });
    expect(nextSort({ key: "nombre", dir: 1 }, "nombre")).toEqual({ key: "nombre", dir: -1 });
    expect(nextSort({ key: "nombre", dir: -1 }, "nombre")).toBeNull();
    expect(nextSort({ key: "nombre", dir: 1 }, "asist")).toEqual({ key: "asist", dir: 1 });
    expect(nextSort({ key: "nombre", dir: 1 }, "fecha")).toBeNull();
  });

  it("puts missing rolls first when sorting by attendance", () => {
    const rows = [
      taken(1, "2026-10-01", 6, 12),
      activity(2, { activity_date: "2026-12-01" }),
      activity(3, { activity_date: "2026-10-05" }),
      taken(4, "2026-10-02", 12, 12),
    ];
    expect(sortRows(rows, { key: "asist", dir: 1 }, CONQ, TODAY).map((row) => row.activity_id)).toEqual([3, 1, 4, 2]);
    expect(sortRows(rows, null, CONQ, TODAY).map((row) => row.activity_id)).toEqual([1, 4, 3, 2]);
  });
});

describe("calendar", () => {
  const camp = activity(1, { activity_date: "2026-10-30", activity_end_date: "2026-11-02" });

  it("fills every day of a multi-day activity", () => {
    expect(occursOn(camp, "2026-11-01")).toBe(true);
    expect(occursOn(camp, "2026-11-03")).toBe(false);
  });

  it("shows it in both months and counts it where it starts", () => {
    expect(rowsInMonth([camp], "2026-11")).toEqual([camp]);
    expect(countStartingIn([camp], "2026-10")).toBe(1);
    expect(countStartingIn([camp], "2026-11")).toBe(0);
  });
});
