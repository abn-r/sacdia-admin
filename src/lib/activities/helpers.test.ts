import { describe, expect, it } from "vitest";
import {
  isEmptyOrHttpUrl,
  normalizeActivity,
  optionalText,
  parseRoster,
  parseSectionMembers,
  parseSeriesSessions,
} from "@/lib/activities/helpers";

describe("isEmptyOrHttpUrl", () => {
  it("accepts an empty image because the API treats it as optional", () => {
    expect(isEmptyOrHttpUrl(undefined)).toBe(true);
    expect(isEmptyOrHttpUrl("")).toBe(true);
    expect(isEmptyOrHttpUrl("   ")).toBe(true);
  });

  it("accepts absolute http and https URLs", () => {
    expect(isEmptyOrHttpUrl("https://cdn.example.org/a.png")).toBe(true);
    expect(isEmptyOrHttpUrl("http://example.org/a.png")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isEmptyOrHttpUrl("example.org/a.png")).toBe(false);
    expect(isEmptyOrHttpUrl("ftp://example.org/a.png")).toBe(false);
    expect(isEmptyOrHttpUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("optionalText", () => {
  it("omits empty values and trims the rest", () => {
    expect(optionalText("")).toBeUndefined();
    expect(optionalText("  ")).toBeUndefined();
    expect(optionalText(undefined)).toBeUndefined();
    expect(optionalText(" https://a.b/c.png ")).toBe("https://a.b/c.png");
  });
});

describe("normalizeActivity", () => {
  it("reads the flat club_id, the series rule and the names of who came", () => {
    const activity = normalizeActivity({
      activity_id: 5,
      name: "Club de lectura",
      club_id: 9,
      club_section_id: 3,
      activity_date: "2026-10-17T00:00:00.000Z",
      series: { activity_series_id: 4, kind: "interval", interval_days: 14, weekdays: [], until_date: "2026-12-19T00:00:00.000Z" },
      attendee_profiles: [{ user_id: "u1", name: "Mateo", paternal_last_name: "Herrera", maternal_last_name: null, user_image: null }],
      section_attendance: [{ club_section_id: 3, present: 9, expected: 12 }],
    });
    expect(activity.club_id).toBe(9);
    expect(activity.series).toEqual({ activity_series_id: 4, kind: "interval", interval_days: 14, weekdays: [], until_date: "2026-12-19" });
    expect(activity.attendee_profiles).toEqual([{ user_id: "u1", name: "Mateo Herrera", user_image: null }]);
    expect(activity.section_attendance).toEqual([{ club_section_id: 3, present: 9, expected: 12 }]);
  });

  it("keeps series null when the API sends none", () => {
    expect(normalizeActivity({ activity_id: 1, name: "A", series: null }).series).toBeNull();
  });

  it("names the creator from name and first last name, null when absent", () => {
    const created = normalizeActivity({
      activity_id: 1,
      name: "A",
      users: { name: "Mateo", paternal_last_name: "Herrera", user_image: "users/abc.png" },
    });
    expect(created.created_by_name).toBe("Mateo Herrera");
    expect(created.created_by_image).toBeNull();
    expect(normalizeActivity({ activity_id: 1, name: "A" }).created_by_name).toBeNull();
    expect(
      normalizeActivity({ activity_id: 1, name: "A", users: { name: "Mateo", user_image: "https://cdn.example.org/a.png" } })
        .created_by_image,
    ).toBe("https://cdn.example.org/a.png");
  });
});

describe("list and series parsers", () => {
  it("reads the top-level section_members, empty when absent", () => {
    expect(parseSectionMembers({ data: [], section_members: [{ club_section_id: 3, members: 32 }, { club_section_id: "x" }] })).toEqual([
      { club_section_id: 3, members: 32 },
    ]);
    expect(parseSectionMembers({ data: [] })).toEqual([]);
  });

  it("orders the series sessions and keeps the cancelled flag", () => {
    expect(
      parseSeriesSessions([
        { activity_id: 2, activity_date: "2026-10-24", activity_time: "16:00", active: false },
        { activity_id: 1, activity_date: "2026-10-17", activity_time: null, active: true },
      ]),
    ).toEqual([
      { activity_id: 1, activity_date: "2026-10-17", activity_time: null, active: true },
      { activity_id: 2, activity_date: "2026-10-24", activity_time: "16:00", active: false },
    ]);
  });

  it("reads the attendance roster", () => {
    const roster = parseRoster({
      activity_id: 1,
      members: [{ user_id: "u1", name: "Mateo Herrera", rsvp: "going", club_section_id: 3, club_section_ids: [3, 4], sections: [{ club_section_id: 3, role_name: "member", class_name: "Amigo" }] }],
    });
    expect(roster).toEqual([
      {
        user_id: "u1",
        name: "Mateo Herrera",
        user_image: null,
        rsvp: "going",
        confirmed: false,
        club_section_id: 3,
        club_section_ids: [3, 4],
        sections: [{ club_section_id: 3, role_name: "member", class_name: "Amigo" }],
      },
    ]);
  });
});
