import { describe, expect, it } from "vitest";
import type { Activity, AttendanceRosterMember } from "@/lib/api/activities";
import { groupRoster, initialDraft, missingQueue, rollIsDirty, rollPayloadIds, rollVisible, savedFigure } from "./roll";

const CONQ = 3;
const AVEN = 4;
const TODAY = "2026-11-24";

function member(id: string, name: string, sections: number[]): AttendanceRosterMember {
  return {
    user_id: id,
    name,
    user_image: null,
    rsvp: null,
    confirmed: false,
    club_section_id: sections[0]!,
    club_section_ids: sections,
    sections: sections.map((section) => ({ club_section_id: section, role_name: "member", class_name: null })),
  };
}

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
    activity_place: "Templo",
    activity_type_id: 1,
    active: true,
    attendees: null,
    ...partial,
  };
}

const ROSTER = [member("u1", "Mateo Herrera", [CONQ]), member("u2", "Ana Ruiz", [CONQ, AVEN]), member("u3", "Sara Díaz", [AVEN])];

describe("rollPayloadIds", () => {
  it("sends the checked roster people plus everyone already listed who is not on the roster", () => {
    const ids = rollPayloadIds(new Set(["u2"]), ROSTER, ["u1", "left-club", "qr-scan"]);
    expect(ids).toEqual(["u2", "left-club", "qr-scan"]);
  });

  it("drops an unchecked roster person and sends an empty list when nobody came", () => {
    expect(rollPayloadIds(new Set(), ROSTER, ["u1"])).toEqual([]);
    expect(rollPayloadIds(new Set(["u1", "u3"]), ROSTER, null)).toEqual(["u1", "u3"]);
  });
});

describe("rollIsDirty", () => {
  it("a list never taken is dirty once touched", () => {
    expect(rollIsDirty(new Set(), new Set(), true, false)).toBe(false);
    expect(rollIsDirty(new Set(), new Set(), true, true)).toBe(true);
  });

  it("a taken list is dirty only when the marks differ", () => {
    const original = initialDraft(ROSTER, ["u1", "gone"]);
    expect(original).toEqual(new Set(["u1"]));
    expect(rollIsDirty(new Set(["u1"]), original, false, true)).toBe(false);
    expect(rollIsDirty(new Set(["u2"]), original, false, true)).toBe(true);
  });
});

describe("rollVisible and groupRoster", () => {
  it("searches without accents, filters and sorts by name", () => {
    const draft = new Set(["u3"]);
    expect(rollVisible(ROSTER, draft, "diaz", "all").map((m) => m.user_id)).toEqual(["u3"]);
    expect(rollVisible(ROSTER, draft, "", "missing").map((m) => m.user_id)).toEqual(["u2", "u1"]);
    expect(rollVisible(ROSTER, draft, "", "present").map((m) => m.user_id)).toEqual(["u3"]);
  });

  it("lists each person once, under their first participating section", () => {
    const joint = activity(1, { section_ids: [CONQ, AVEN], is_joint: true });
    const groups = groupRoster(joint, ROSTER);
    expect(groups.map((g) => [g.sectionId, g.members.map((m) => m.user_id)])).toEqual([
      [CONQ, ["u1", "u2"]],
      [AVEN, ["u3"]],
    ]);
  });
});

describe("missingQueue", () => {
  const rows = [
    activity(1, { activity_date: "2026-10-03" }),
    activity(2, { activity_date: "2026-10-10" }),
    activity(3, { activity_date: "2026-11-07" }),
    activity(4, { activity_date: "2026-12-05" }),
  ];

  it("takes the next missing roll after the saved one, else the first", () => {
    expect(missingQueue(rows, 2, TODAY).next?.activity_id).toBe(3);
    expect(missingQueue(rows, 3, TODAY).next?.activity_id).toBe(1);
    expect(missingQueue(rows, 3, TODAY).remaining.map((row) => row.activity_id)).toEqual([1, 2]);
  });

  it("has nothing next when every past activity has a roll", () => {
    expect(missingQueue([rows[0]!], 1, TODAY)).toEqual({ remaining: [], next: null });
  });
});

describe("savedFigure", () => {
  it("sums the sections once the server sent the roll", () => {
    expect(savedFigure(activity(1))).toBeNull();
    const joint = activity(2, {
      section_ids: [CONQ, AVEN],
      section_attendance: [
        { club_section_id: CONQ, present: 9, expected: 12 },
        { club_section_id: AVEN, present: 4, expected: 6 },
      ],
    });
    expect(savedFigure(joint)).toEqual({ present: 13, expected: 18 });
  });
});
