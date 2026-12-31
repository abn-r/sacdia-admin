import { describe, expect, it } from "vitest";

import type {
  InsuranceCounts,
  InsuranceCoverage,
  InsurancePerson,
} from "@/lib/api/insurance-coverage";
import {
  DEFAULT_COVERAGE_SORT,
  clubCoverageHref,
  clubRows,
  configHrefFor,
  countByFilter,
  daysSince,
  fieldRows,
  filterPeople,
  isGroupOpen,
  matchClub,
  nextCoverageSort,
  sortCoverageRows,
  sumCounts,
  totalsOf,
} from "./coverage";

function counts(over: Partial<InsuranceCounts> = {}): InsuranceCounts {
  return { total: 10, covered: 10, uninsured: 0, in_order: 0, in_review: 0, proof_rejected: 0, free: 0, ...over };
}

const COVERAGE: Pick<InsuranceCoverage, "clubs" | "local_fields"> = {
  local_fields: [
    {
      local_field_id: 1,
      name: "Campo Norte",
      clubs_count: 2,
      counts: counts({ total: 20, covered: 12, uninsured: 8 }),
      prices: [
        { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 2, insurance_cycle_config_id: 1, unit_cost: "350.00" },
      ],
      purchase_deadline: "2027-02-28",
      deadline_locked: false,
      has_payment_instructions: true,
    },
    {
      local_field_id: 2,
      name: "Campo Sur",
      clubs_count: 1,
      counts: counts(),
      prices: [
        { club_type_id: 2, club_type_name: "Aventureros", clubs_count: 1, insurance_cycle_config_id: null, unit_cost: null },
      ],
      purchase_deadline: null,
      deadline_locked: false,
      has_payment_instructions: true,
    },
  ],
  clubs: [
    {
      club_id: 10,
      name: "Orión",
      church_name: "Iglesia Central",
      local_field_id: 1,
      sections: [{ club_section_id: 100, club_type_id: 1, club_type_name: "Conquistadores", has_price: true }],
      counts: counts({ covered: 2, uninsured: 8 }),
    },
    {
      club_id: 11,
      name: "Alfa",
      church_name: null,
      local_field_id: 1,
      sections: [{ club_section_id: 101, club_type_id: 1, club_type_name: "Conquistadores", has_price: true }],
      counts: counts(),
    },
    {
      club_id: 12,
      name: "Delta",
      church_name: "Iglesia del Valle",
      local_field_id: 2,
      sections: [{ club_section_id: 102, club_type_id: 2, club_type_name: "Aventureros", has_price: false }],
      counts: counts(),
    },
  ],
};

function person(id: string, name: string, status: InsurancePerson["status"]): InsurancePerson {
  return { user_id: id, name, picture: null, role_label: "Miembro", is_staff: false, status, coverage: null, active_order: null };
}

describe("club and field rows", () => {
  it("narrows clubs to a field and marks what is pending", () => {
    const rows = clubRows(COVERAGE, 1);
    expect(rows.map((row) => row.name)).toEqual(["Orión", "Alfa"]);
    expect(rows.map((row) => row.pending)).toEqual([true, false]);
    expect(rows[0].fieldName).toBe("Campo Norte");
  });

  it("counts a club without a price as pending even with everyone covered", () => {
    const delta = clubRows(COVERAGE, null).find((row) => row.id === 12);
    expect(delta?.pending).toBe(true);
    expect(delta?.mark?.kind).toBe("no_price");
  });

  it("builds field rows with the clubs count", () => {
    const rows = fieldRows(COVERAGE);
    expect(rows.map((row) => [row.name, row.clubsCount, row.pending])).toEqual([
      ["Campo Norte", 2, true],
      ["Campo Sur", 1, true],
    ]);
  });

  it("finds clubs by name or church without accents", () => {
    const [orion] = clubRows(COVERAGE, 1);
    expect(matchClub(orion, "orion")).toBe(true);
    expect(matchClub(orion, "CENTRAL")).toBe(true);
    expect(matchClub(orion, "valle")).toBe(false);
    expect(matchClub(orion, "  ")).toBe(true);
  });
});

describe("sorting", () => {
  it("puts the most uninsured first by default, ties by name", () => {
    const rows = sortCoverageRows(clubRows(COVERAGE, null), DEFAULT_COVERAGE_SORT);
    expect(rows.map((row) => row.name)).toEqual(["Orión", "Alfa", "Delta"]);
  });

  it("flips the same column and starts names A→Z, figures high→low", () => {
    expect(nextCoverageSort(DEFAULT_COVERAGE_SORT, "uninsured")).toEqual({ key: "uninsured", dir: 1 });
    expect(nextCoverageSort(DEFAULT_COVERAGE_SORT, "name")).toEqual({ key: "name", dir: 1 });
    expect(nextCoverageSort(DEFAULT_COVERAGE_SORT, "covered")).toEqual({ key: "covered", dir: -1 });
  });

  it("sorts by name ascending", () => {
    const rows = sortCoverageRows(clubRows(COVERAGE, null), { key: "name", dir: 1 });
    expect(rows.map((row) => row.name)).toEqual(["Alfa", "Delta", "Orión"]);
  });

  it("sums totals and counts", () => {
    expect(totalsOf(clubRows(COVERAGE, 1))).toEqual({ total: 20, covered: 12, uninsured: 8, process: 0, free: 0 });
    expect(sumCounts([counts(), counts({ free: 2 })]).free).toBe(2);
  });
});

describe("people of a club", () => {
  const people = [
    person("a", "Zoe", "covered"),
    person("b", "Ana", "in_review"),
    person("c", "Iván", "uninsured"),
    person("d", "Beto", "proof_rejected"),
  ];

  it("orders uninsured, rejected, waiting, in review, covered", () => {
    expect(filterPeople(people, { status: "all", query: "" }).map((p) => p.name)).toEqual([
      "Iván",
      "Beto",
      "Ana",
      "Zoe",
    ]);
  });

  it("filters by state group and by name", () => {
    expect(filterPeople(people, { status: "process", query: "" }).map((p) => p.name)).toEqual(["Beto", "Ana"]);
    expect(filterPeople(people, { status: "all", query: "ivan" }).map((p) => p.name)).toEqual(["Iván"]);
    expect(countByFilter(people, "process")).toBe(2);
    expect(countByFilter(people, "all")).toBe(4);
  });

  it("folds a section with nothing pending, opens it while filtering only if it matches", () => {
    expect(isGroupOpen({ filtering: false, matches: 0, choice: undefined, pending: 0, hasPrice: true })).toBe(false);
    expect(isGroupOpen({ filtering: false, matches: 0, choice: undefined, pending: 2, hasPrice: true })).toBe(true);
    expect(isGroupOpen({ filtering: false, matches: 0, choice: undefined, pending: 0, hasPrice: false })).toBe(true);
    expect(isGroupOpen({ filtering: false, matches: 0, choice: true, pending: 0, hasPrice: true })).toBe(true);
    expect(isGroupOpen({ filtering: true, matches: 0, choice: true, pending: 3, hasPrice: true })).toBe(false);
    expect(isGroupOpen({ filtering: true, matches: 1, choice: false, pending: 0, hasPrice: true })).toBe(true);
  });
});

describe("links", () => {
  it("opens Configuración only for the viewer's own field or a super-admin's pick", () => {
    const own = { can_configure: true, config_local_field_id: 1, can_choose_config_field: false };
    expect(configHrefFor(own, 1, "/c")).toBe("/c");
    expect(configHrefFor(own, 2, "/c")).toBeNull();
    const superAdmin = { can_configure: true, config_local_field_id: null, can_choose_config_field: true };
    expect(configHrefFor(superAdmin, 2, "/c")).toBe("/c?local_field_id=2");
    expect(configHrefFor({ ...own, can_configure: false }, 1, "/c")).toBeNull();
  });

  it("builds the club link with the person", () => {
    expect(clubCoverageHref(10)).toBe("/dashboard/insurance/clubs/10");
    expect(clubCoverageHref(10, "u 1")).toBe("/dashboard/insurance/clubs/10?person=u%201");
  });

  it("counts whole UTC days since a date", () => {
    expect(daysSince("2026-12-01T10:00:00Z", new Date("2026-12-11T03:00:00Z"))).toBe(10);
    expect(daysSince("2026-12-20", new Date("2026-12-11T03:00:00Z"))).toBe(0);
  });
});
