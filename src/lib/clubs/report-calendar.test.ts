import { describe, expect, it } from "vitest";
import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";
import type { ClubDelivery, ClubDeliveryMonth } from "@/lib/api/reports-delivery";
import { buildReportCalendar, type CalendarYear } from "./report-calendar";

const Y2024: CalendarYear = { id: 9, start_date: "2024-01-01", end_date: "2024-12-31" };
const Y2025: CalendarYear = { id: 10, start_date: "2025-01-01T00:00:00.000Z", end_date: "2025-12-31T00:00:00.000Z" };
const Y2026: CalendarYear = { id: 11, start_date: "2026-01-01", end_date: "2026-12-31" };
const Y2027: CalendarYear = { id: 12, start_date: "2027-01-01", end_date: "2027-12-31" };
const CALENDAR = [Y2024, Y2025, Y2026, Y2027];

const annual = (overrides: Partial<AnnualReport> = {}): AnnualReport => ({
  annual_report_id: 31,
  club_id: 4,
  club_section_id: 7,
  ecclesiastical_year_id: 10,
  ecclesiastical_year: { year_id: 10, start_date: "2025-01-01", end_date: "2025-12-31" },
  status: "finalized",
  created_at: "2026-01-02T15:00:00.000Z",
  ...overrides,
});

const quarterly = (overrides: Partial<QuarterlyReport> = {}): QuarterlyReport => ({
  quarterly_report_id: 11,
  club_id: 4,
  club_section_id: 7,
  year: 2026,
  ecclesiastical_year_id: 11,
  quarter: 2,
  status: "draft",
  created_at: "2026-07-02T15:00:00.000Z",
  ...overrides,
});

const build = (input: Partial<Parameters<typeof buildReportCalendar>[0]> = {}) =>
  buildReportCalendar({
    years: CALENDAR,
    annual: [],
    quarterly: [],
    registeredAt: null,
    today: "2026-12-05",
    ...input,
  });

describe("buildReportCalendar", () => {
  it("lists the started ecclesiastical years, newest first, down to the registration year", () => {
    const years = build({ registeredAt: "2025-03-10T12:00:00.000Z" });

    expect(years.map((year) => year.label)).toEqual(["2026", "2025"]);
    expect(years[0]).toMatchObject({ yearId: 11, current: true, registeredIn: false });
    expect(years[1]).toMatchObject({ yearId: 10, current: false, registeredIn: true });
  });

  it("leaves out years that have not started", () => {
    expect(build().map((year) => year.yearId)).not.toContain(12);
  });

  it("keys every cell by ecclesiastical year and quarter, with the report page period", () => {
    const [year] = build();

    expect(year?.cells.map((cell) => [cell.key, cell.period])).toEqual([
      ["q-11-1", "11-t1"],
      ["q-11-2", "11-t2"],
      ["q-11-3", "11-t3"],
      ["q-11-4", "11-t4"],
      ["a-11", "11"],
    ]);
    expect(year?.cells.slice(0, 4).map((cell) => [cell.start, cell.end])).toEqual([
      ["2026-01-01", "2026-03-31"],
      ["2026-04-01", "2026-06-30"],
      ["2026-07-01", "2026-09-30"],
      ["2026-10-01", "2026-12-31"],
    ]);
  });

  it("counts quarters from start_date in a year that runs October to September", () => {
    const octSep: CalendarYear = { id: 20, start_date: "2025-10-01", end_date: "2026-09-30" };
    const years = build({
      years: [octSep],
      today: "2026-02-10",
      quarterly: [quarterly({ ecclesiastical_year_id: 20, quarter: 1, year: 2025, status: "finalized" })],
    });

    expect(years).toHaveLength(1);
    expect(years[0]).toMatchObject({ label: "2025–2026", current: true });
    expect(years[0]?.months[0]).toEqual({ year: 2025, month: 10 });
    expect(years[0]?.cells.slice(0, 4).map((cell) => [cell.start, cell.end, cell.state])).toEqual([
      ["2025-10-01", "2025-12-31", "closed"],
      ["2026-01-01", "2026-03-31", "missing"],
      ["2026-04-01", "2026-06-30", "notStarted"],
      ["2026-07-01", "2026-09-30", "notStarted"],
    ]);
    expect(years[0]?.cells[4]).toMatchObject({ start: "2025-10-01", end: "2026-09-30" });
  });

  it("matches a quarterly report by its ecclesiastical year, not by its calendar year", () => {
    const years = build({ quarterly: [quarterly({ ecclesiastical_year_id: 10, year: 2026, quarter: 2 })] });

    expect(years.find((year) => year.yearId === 10)?.cells[1]).toMatchObject({ state: "open" });
    expect(years.find((year) => year.yearId === 11)?.cells[1]).toMatchObject({ state: "missing" });
  });

  it("takes a year from a report when the catalog did not load", () => {
    const years = build({ years: [], annual: [annual()] });

    expect(years.map((year) => year.yearId)).toEqual([10]);
    expect(years[0]?.cells.at(-1)).toMatchObject({ state: "closed" });
  });

  it("marks a finalized quarter as closed with its closing date, a draft as open", () => {
    const [year] = build({
      quarterly: [
        quarterly({ quarterly_report_id: 10, quarter: 1, status: "finalized", finalized_at: "2026-04-03T10:00:00.000Z" }),
        quarterly({ quarterly_report_id: 11, quarter: 2, status: "draft" }),
      ],
    });

    expect(year?.cells[0]).toMatchObject({ state: "closed", closedAt: "2026-04-03T10:00:00.000Z" });
    expect(year?.cells[0]?.sections[0]).toMatchObject({ state: "report", id: 10, reportState: "closed" });
    expect(year?.cells[1]).toMatchObject({ state: "open", closedAt: null });
    expect(year?.cells[1]?.sections[0]).toMatchObject({ state: "report", id: 11, reportState: "open" });
  });

  it("puts the annual report in its own ecclesiastical year", () => {
    const years = build({ annual: [annual({ finalized_at: "2026-01-05T09:00:00.000Z" })], registeredAt: "2025-01-10T00:00:00.000Z" });

    expect(years.find((year) => year.yearId === 10)?.cells.at(-1)).toMatchObject({
      kind: "annual",
      state: "closed",
      closedAt: "2026-01-05T09:00:00.000Z",
    });
    const current = years.find((year) => year.yearId === 11);
    expect(current?.cells.at(-1)).toMatchObject({ state: "missing" });
    expect(current?.cells.at(-1)?.sections[0]).toMatchObject({ sectionId: 7, state: "missing", id: null });
  });

  it("marks quarters that ended before the club was registered", () => {
    const years = build({ registeredAt: "2025-06-15T00:00:00.000Z" });

    expect(years.find((year) => year.yearId === 10)?.cells.map((cell) => cell.state)).toEqual([
      "beforeClub",
      "missing", // the registration quarter still counts
      "missing",
      "missing",
      "missing",
    ]);
  });

  it("marks quarters that have not started", () => {
    const [year] = build({ today: "2026-05-10" });

    expect(year?.cells.map((cell) => cell.state)).toEqual(["missing", "missing", "notStarted", "notStarted", "missing"]);
  });

  it("keeps an old year that holds a report even before the registration", () => {
    const years = build({
      registeredAt: "2026-02-01T00:00:00.000Z",
      quarterly: [quarterly({ ecclesiastical_year_id: 9, year: 2024, quarter: 4, status: "finalized" })],
    });

    const old = years.find((year) => year.yearId === 9);
    expect(old?.cells[0]).toMatchObject({ state: "beforeClub" });
    expect(old?.cells[3]).toMatchObject({ state: "closed" });
    expect(years.map((year) => year.yearId)).not.toContain(10);
  });

  describe("per section", () => {
    /** Owed months of year 11 (2026) per section, as the backend sends them. */
    const deliveryOf = (
      sections: { id: number; months: { month: number; state?: ClubDeliveryMonth["state"] }[] }[],
    ): ClubDelivery => ({
      club_id: 4,
      as_of: "2026-12-05T18:00:00.000Z",
      years: [
        {
          ecclesiastical_year: {
            year_id: 11,
            label: "2026",
            start_date: "2026-01-01",
            end_date: "2026-12-31",
            active: true,
          },
          sections: sections.map((section) => ({
            club_section_id: section.id,
            club_type: null,
            months: section.months.map(({ month, state }) => ({
              year: 2026,
              month,
              state: state ?? "delivered",
              capture_kind: null,
              late_reason: null,
              delivered_at: null,
              days_late: 0,
              cut_at: "2026-12-05T23:00:00.000Z",
              monthly_report_id: null,
              status: null,
              has_club_data: true,
            })),
          })),
        },
      ],
    });
    const allYear = Array.from({ length: 12 }, (_, index) => ({ month: index + 1 }));
    const quarter = (id: number, section: number, overrides: Partial<QuarterlyReport> = {}) =>
      quarterly({ quarterly_report_id: id, club_section_id: section, quarter: 3, status: "finalized", ...overrides });
    const q3 = (years: ReturnType<typeof build>) => years[0]?.cells[2];

    it("gives each section its own row in the order of the sections, one report each", () => {
      const years = build({ sections: [8, 7], quarterly: [quarter(30, 7), quarter(31, 8, { status: "draft" })] });

      expect(q3(years)?.sections.map((row) => [row.sectionId, row.state, row.id])).toEqual([
        [8, "report", 31],
        [7, "report", 30],
      ]);
    });

    it("shares one state for the period: open while any report is a draft, closed when all are final", () => {
      const mixed = build({ sections: [7, 8], quarterly: [quarter(30, 7), quarter(31, 8, { status: "draft" })] });
      expect(q3(mixed)).toMatchObject({ state: "open", closedAt: null });

      const allClosed = build({
        sections: [7, 8],
        quarterly: [
          quarter(30, 7, { finalized_at: "2026-10-02T00:00:00.000Z" }),
          quarter(31, 8, { finalized_at: "2026-10-05T00:00:00.000Z" }),
        ],
      });
      expect(q3(allClosed)).toMatchObject({ state: "closed", closedAt: "2026-10-05T00:00:00.000Z" });
    });

    it("marks a section without a report as missing in a past period", () => {
      const years = build({
        sections: [7, 8],
        quarterly: [quarter(30, 7)],
        delivery: deliveryOf([
          { id: 7, months: allYear },
          { id: 8, months: allYear },
        ]),
      });

      expect(q3(years)?.sections.map((row) => row.state)).toEqual(["report", "missing"]);
    });

    it("a section that owes no month of the period has nothing missing", () => {
      const years = build({
        sections: [7, 8],
        quarterly: [quarter(30, 7)],
        delivery: deliveryOf([
          { id: 7, months: allYear },
          { id: 8, months: [{ month: 11, state: "late" }] },
        ]),
      });

      expect(q3(years)?.sections.map((row) => row.state)).toEqual(["report", "none"]);
      expect(years[0]?.cells[3]?.sections.map((row) => row.state)).toEqual(["missing", "missing"]);
    });

    it("never lists a section that owes nothing and has no report (Estella's Guías Mayores)", () => {
      const years = build({
        sections: [7, 8, 9],
        quarterly: [quarter(30, 7)],
        delivery: deliveryOf([
          { id: 7, months: allYear },
          { id: 8, months: [{ month: 11, state: "late" }] },
          { id: 9, months: [] },
        ]),
      });

      for (const cell of years[0]?.cells ?? []) {
        expect(cell.sections.map((row) => row.sectionId)).not.toContain(9);
      }
    });

    it("notes where a section started and which months are late", () => {
      const only = deliveryOf([{ id: 7, months: [{ month: 9 }] }]);
      expect(q3(build({ sections: [7], quarterly: [quarter(30, 7)], delivery: only }))?.sections[0]?.note).toEqual({
        kind: "only",
        months: [9],
      });

      const gap = deliveryOf([
        {
          id: 7,
          months: [
            { month: 7 },
            { month: 8, state: "late" },
            { month: 9, state: "closed_undelivered" },
          ],
        },
      ]);
      // Only the months the backend resolved as late; closed undelivered is final.
      expect(q3(build({ sections: [7], quarterly: [quarter(30, 7)], delivery: gap }))?.sections[0]?.note).toEqual({
        kind: "missing",
        months: [8],
      });
    });

    it("does not invent rows for sections the viewer cannot see", () => {
      const years = build({
        sections: [7, 8],
        quarterly: [quarter(30, 7)],
        delivery: deliveryOf([{ id: 7, months: allYear }]),
      });

      expect(q3(years)?.sections.map((row) => row.sectionId)).toEqual([7]);
    });

    it("keeps a report row of a section the club payload does not list", () => {
      const years = build({
        sections: [7],
        quarterly: [quarter(30, 9, { club_section: { club_section_id: 9, club_type: { name: "Guías Mayores" } } })],
      });

      expect(q3(years)?.sections).toEqual([
        expect.objectContaining({ sectionId: 9, fallbackName: "Guías Mayores", state: "report" }),
      ]);
    });
  });
});
