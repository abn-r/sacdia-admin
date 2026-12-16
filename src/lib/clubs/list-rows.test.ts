import { describe, expect, it } from "vitest";

import type { ClubListItem, ClubListSection } from "./fetch-list";
import {
  clubLocationLine,
  clubNextStep,
  groupClubs,
  hasSignals,
  sectionMatches,
  sectionStep,
} from "./list-rows";

function section(over: Partial<NonNullable<ClubListSection["signals"]>> = {}, active = true): ClubListSection {
  return {
    club_section_id: 1,
    active,
    club_types: { name: "Conquistadores" },
    signals: {
      members: 10,
      director: { user_id: "u1", name: "Héctor Ortega" },
      next_year_director: { status: "activated", user_id: "u1", name: "Héctor Ortega" },
      to_enroll: 0,
      vacancies: [],
      report: { year: 2026, month: 11, state: "delivered", days_late: null },
      ...over,
    },
  };
}

describe("clubLocationLine", () => {
  it("joins district and church with a middle dot", () => {
    expect(
      clubLocationLine({ district: { name: "Norte" }, church: { name: "Iglesia Central de Valle Alto" } }),
    ).toBe("Norte · Iglesia Central de Valle Alto");
  });

  it("skips what the API did not send and never falls back to an id", () => {
    expect(clubLocationLine({ church: { name: "Iglesia Horizonte" }, district_id: 12 })).toBe(
      "Iglesia Horizonte",
    );
    expect(clubLocationLine({ district_id: 12, church_id: 40 })).toBe("");
  });
});

describe("sectionStep", () => {
  it("follows the order of urgency", () => {
    expect(sectionStep(section({ director: null, to_enroll: 3 }))).toBe("no_director");
    expect(sectionStep(section({ next_year_director: { status: "none" }, to_enroll: 3 }))).toBe(
      "no_director_next_year",
    );
    expect(sectionStep(section({ next_year_director: { status: "blocked" } }))).toBe(
      "no_director_next_year",
    );
    expect(sectionStep(section({ to_enroll: 3, vacancies: ["secretary"] }))).toBe("to_enroll");
    expect(sectionStep(section({ vacancies: ["secretary"] }))).toBe("vacancies");
    expect(
      sectionStep(section({ report: { year: 2026, month: 11, state: "late", days_late: 4 } })),
    ).toBe("late_report");
    expect(sectionStep(section())).toBe("ready");
  });

  it("does not count a scheduled successor, or a report still in capture, as pending", () => {
    expect(sectionStep(section({ next_year_director: { status: "scheduled", user_id: "u9" } }))).toBe(
      "ready",
    );
    expect(
      sectionStep(section({ report: { year: 2026, month: 11, state: "capture", days_late: null } })),
    ).toBe("ready");
  });

  it("is null, never «ready», for a section without signals", () => {
    expect(sectionStep({ club_section_id: 1, active: true })).toBeNull();
  });
});

describe("sectionMatches", () => {
  it("matches only active sections that have the pending of the tab", () => {
    expect(sectionMatches(section({ to_enroll: 2 }), "to_enroll")).toBe(true);
    expect(sectionMatches(section({ to_enroll: 0 }), "to_enroll")).toBe(false);
    expect(sectionMatches(section({ to_enroll: 2 }, false), "to_enroll")).toBe(false);
    expect(sectionMatches(section({ vacancies: ["treasurer"] }), "needs_action")).toBe(true);
    expect(sectionMatches(section(), "needs_action")).toBe(false);
  });
});

describe("clubNextStep", () => {
  const club: ClubListItem = {
    club_id: 1,
    name: "Club Orión",
    active: true,
    club_sections: [
      { ...section({ to_enroll: 2 }), club_section_id: 20, club_types: { name: "Aventureros" } },
      { ...section({ to_enroll: 6 }), club_section_id: 21, club_types: { name: "Guías Mayores" } },
      { ...section({ director: null }), club_section_id: 22, club_types: { name: "Conquistadores" } },
    ],
    signals: {
      step: "no_director",
      step_section: { club_section_id: 22, club_type_name: "Conquistadores" },
      more: 2,
      members: 30,
    },
  };

  it("shows the club's worst step with «Todos» and «Necesitan algo»", () => {
    for (const tab of ["all", "needs_action"] as const) {
      expect(clubNextStep(club, tab)).toMatchObject({
        step: "no_director",
        typeName: "Conquistadores",
        more: 2,
      });
    }
  });

  it("shows what the tab names, from the section with most of it", () => {
    expect(clubNextStep(club, "to_enroll")).toMatchObject({
      step: "to_enroll",
      typeName: "Guías Mayores",
      amount: 6,
      more: 1,
    });
  });

  it("falls back to the club's own step when no section matches", () => {
    expect(clubNextStep(club, "late_report")).toMatchObject({ step: "no_director", more: 2 });
  });

  it("is null without signals", () => {
    expect(clubNextStep({ name: "x" }, "all")).toBeNull();
  });
});

describe("groupClubs", () => {
  it("splits a page into pending, ready and inactive clubs", () => {
    const signals = (step: "ready" | "no_director") => ({
      step,
      step_section: null,
      more: 0,
      members: 1,
    });
    const groups = groupClubs([
      { club_id: 1, active: true, signals: signals("no_director") },
      { club_id: 2, active: true, signals: signals("ready") },
      { club_id: 3, active: false, signals: signals("ready") },
    ]);

    expect(groups.needs.map((c) => c.club_id)).toEqual([1]);
    expect(groups.ready.map((c) => c.club_id)).toEqual([2]);
    expect(groups.inactive.map((c) => c.club_id)).toEqual([3]);
  });
});

describe("hasSignals", () => {
  it("is false when a club or one of its active sections has none", () => {
    expect(hasSignals([])).toBe(true);
    expect(hasSignals([{ club_id: 1 }])).toBe(false);
    expect(
      hasSignals([
        {
          club_id: 1,
          signals: { step: "ready", step_section: null, more: 0, members: 0 },
          club_sections: [{ club_section_id: 1, active: true }],
        },
      ]),
    ).toBe(false);
  });
});
