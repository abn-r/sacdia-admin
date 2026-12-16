import { describe, expect, it } from "vitest";

import { buildClubsListParams, parseClubsSignalsMeta } from "./fetch-list";

describe("buildClubsListParams", () => {
  it("sends the trimmed search text to the backend", () => {
    const params = buildClubsListParams({ page: 2, limit: 20, search: "  Orión " });

    expect(params.get("search")).toBe("Orión");
    expect(params.get("page")).toBe("2");
  });

  it("asks for the managed list with its signals, never the post-registration directory", () => {
    const params = buildClubsListParams({ page: 1, limit: 20 });

    expect(params.get("scope")).toBe("managed");
    expect(params.get("include")).toBe("signals");
  });

  it("omits a blank search", () => {
    const params = buildClubsListParams({ page: 1, limit: 20, search: "   " });

    expect(params.has("search")).toBe(false);
  });

  it("sends the tab, the district and the field", () => {
    const params = buildClubsListParams({
      page: 1,
      limit: 20,
      signal: "to_enroll",
      districtId: 7,
      localFieldId: 3,
    });

    expect(params.get("signal")).toBe("to_enroll");
    expect(params.get("districtId")).toBe("7");
    expect(params.get("localFieldId")).toBe("3");
  });

  it("leaves the default tab out of the request", () => {
    expect(buildClubsListParams({ page: 1, limit: 20, signal: "all" }).has("signal")).toBe(false);
    expect(buildClubsListParams({ page: 1, limit: 20 }).has("signal")).toBe(false);
  });
});

const META = {
  signal_counts: {
    all: 14,
    needs_action: 11,
    no_director: 1,
    no_director_next_year: 5,
    to_enroll: 8,
    vacancies: 5,
    late_report: 4,
  },
  current_year: { id: 1, label: "2026" },
  next_year: { id: 2, label: "2027" },
  report_month: { year: 2026, month: 11 },
  finding: { sections_no_director_next_year: 5, to_enroll_people: 41 },
  sections_scope: "all",
  reports_visible: true,
  scope_totals: { clubs: 14, sections: 32, members: 645 },
  local_fields: [
    { local_field_id: 1, name: "Campo Valle Alto" },
    { local_field_id: 2, name: "Campo Sur" },
  ],
  districts: [
    { district_id: 1, name: "Centro" },
    { district_id: 2, name: "Río Bajo" },
  ],
};

describe("parseClubsSignalsMeta", () => {
  it("reads the counts, the years, the month and the finding from `meta`", () => {
    const parsed = parseClubsSignalsMeta({ data: [], meta: META });

    expect(parsed).toEqual({
      counts: META.signal_counts,
      currentYear: { id: 1, label: "2026" },
      nextYear: { id: 2, label: "2027" },
      reportMonth: { year: 2026, month: 11 },
      finding: { sectionsNoDirectorNextYear: 5, toEnrollPeople: 41 },
      totals: { clubs: 14, sections: 32, members: 645 },
      sectionsScope: "all",
      reportsVisible: true,
      localFields: [
        { label: "Campo Valle Alto", value: 1 },
        { label: "Campo Sur", value: 2 },
      ],
      districts: [
        { label: "Centro", value: 1 },
        { label: "Río Bajo", value: 2 },
      ],
    });
  });

  it("also reads a `meta` nested under `data`", () => {
    expect(parseClubsSignalsMeta({ data: { data: [], meta: META } })?.counts.all).toBe(14);
  });

  it("keeps a null next year, and counts nothing for the tab that needs it", () => {
    const counts: Record<string, number> = { ...META.signal_counts };
    delete counts.no_director_next_year;
    const parsed = parseClubsSignalsMeta({ meta: { ...META, signal_counts: counts, next_year: null } });

    expect(parsed?.nextYear).toBeNull();
    expect(parsed?.counts.no_director_next_year).toBe(0);
  });

  it("is null when the counts are missing or malformed, so the list says so", () => {
    expect(parseClubsSignalsMeta({ data: [] })).toBeNull();
    expect(parseClubsSignalsMeta({ meta: { ...META, signal_counts: undefined } })).toBeNull();
    expect(
      parseClubsSignalsMeta({ meta: { ...META, signal_counts: { ...META.signal_counts, all: "14" } } }),
    ).toBeNull();
    expect(parseClubsSignalsMeta(null)).toBeNull();
  });

  it("is null without the totals or the districts, so the list says so", () => {
    expect(parseClubsSignalsMeta({ meta: { ...META, scope_totals: undefined } })).toBeNull();
    expect(parseClubsSignalsMeta({ meta: { ...META, districts: undefined } })).toBeNull();
    expect(parseClubsSignalsMeta({ meta: { ...META, local_fields: undefined } })).toBeNull();
    expect(parseClubsSignalsMeta({ meta: { ...META, sections_scope: undefined } })).toBeNull();
    expect(parseClubsSignalsMeta({ meta: { ...META, reports_visible: undefined } })).toBeNull();
  });
});
