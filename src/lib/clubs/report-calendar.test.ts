import { describe, expect, it } from "vitest";
import type { AnnualReport, ClubMonthlyReports, QuarterlyReport } from "@/lib/api/reports";
import { buildReportCalendar } from "./report-calendar";

const annual = (overrides: Partial<AnnualReport> = {}): AnnualReport => ({
  annual_report_id: 31,
  club_id: 4,
  club_section_id: 7,
  ecclesiastical_year_id: 11,
  ecclesiastical_year: { year_id: 11, start_date: "2025-08-01", end_date: "2026-07-31" },
  status: "finalized",
  created_at: "2026-07-02T15:00:00.000Z",
  ...overrides,
});

const quarterly = (overrides: Partial<QuarterlyReport> = {}): QuarterlyReport => ({
  quarterly_report_id: 11,
  club_id: 4,
  club_section_id: 7,
  year: 2026,
  quarter: 2,
  status: "draft",
  created_at: "2026-07-02T15:00:00.000Z",
  ...overrides,
});

const build = (
  input: Partial<Parameters<typeof buildReportCalendar>[0]> = {},
) =>
  buildReportCalendar({
    annual: [],
    quarterly: [],
    registeredAt: null,
    today: "2026-12-05",
    ...input,
  });

describe("buildReportCalendar", () => {
  it("lists years from the current one down to the registration year", () => {
    const years = build({ registeredAt: "2024-03-10T12:00:00.000Z" });

    expect(years.map((year) => year.year)).toEqual([2026, 2025, 2024]);
  });

  it("shows only the current year when nothing is known", () => {
    expect(build().map((year) => year.year)).toEqual([2026]);
  });

  it("extends the rows to years that have reports", () => {
    const years = build({ quarterly: [quarterly({ year: 2023, quarter: 4 })] });

    expect(years.map((year) => year.year)).toEqual([2026, 2025, 2024, 2023]);
  });

  it("gives every year T1-T4 plus the annual cell with each quarter's bounds", () => {
    const [year] = build();

    expect(year?.cells.map((cell) => cell.key)).toEqual([
      "q-2026-1",
      "q-2026-2",
      "q-2026-3",
      "q-2026-4",
      "a-2026",
    ]);
    const bounds = year?.cells.slice(0, 4).map((cell) => [cell.start, cell.end]);
    expect(bounds).toEqual([
      ["2026-01-01", "2026-03-31"],
      ["2026-04-01", "2026-06-30"],
      ["2026-07-01", "2026-09-30"],
      ["2026-10-01", "2026-12-31"],
    ]);
  });

  it("handles the end of February in leap years", () => {
    const years = build({ today: "2024-06-01" });

    expect(years[0]?.cells[0]).toMatchObject({ start: "2024-01-01", end: "2024-03-31" });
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

  it("keys the annual report by the year its ecclesiastical year starts", () => {
    const years = build({ annual: [annual()], registeredAt: "2025-01-10T00:00:00.000Z" });

    const y2026 = years.find((year) => year.year === 2026);
    const y2025 = years.find((year) => year.year === 2025);
    expect(y2025?.cells.at(-1)).toMatchObject({
      kind: "annual",
      state: "closed",
      start: "2025-08-01",
      end: "2026-07-31",
    });
    expect(y2025?.cells.at(-1)?.sections[0]).toMatchObject({ id: 31 });
    expect(y2026?.cells.at(-1)).toMatchObject({ state: "missing" });
    expect(y2026?.cells.at(-1)?.sections[0]).toMatchObject({ sectionId: 7, state: "missing", id: null });
  });

  it("takes the annual closing date from finalized_at", () => {
    const years = build({
      annual: [annual({ finalized_at: "2026-08-05T09:00:00.000Z" })],
      registeredAt: "2025-01-10T00:00:00.000Z",
    });

    expect(years.find((year) => year.year === 2025)?.cells.at(-1)?.closedAt).toBe("2026-08-05T09:00:00.000Z");
  });

  it("marks quarters that ended before the club was registered", () => {
    const years = build({ registeredAt: "2025-06-15T00:00:00.000Z" });
    const y2025 = years.find((year) => year.year === 2025);

    expect(y2025?.cells.map((cell) => cell.state)).toEqual([
      "beforeClub",
      "missing", // the registration quarter still counts
      "missing",
      "missing",
      "missing",
    ]);
  });

  it("marks quarters that have not started and the rest as missing", () => {
    const [year] = build({ today: "2026-05-10" });

    expect(year?.cells.map((cell) => cell.state)).toEqual([
      "missing",
      "missing", // the quarter in progress
      "notStarted",
      "notStarted",
      "missing",
    ]);
  });

  it("marks the annual of a future year as not started when a report pushes the calendar forward", () => {
    const years = build({ quarterly: [quarterly({ year: 2027, quarter: 1 })] });

    expect(years[0]?.year).toBe(2027);
    expect(years[0]?.cells.at(-1)).toMatchObject({ state: "notStarted" });
  });

  it("marks the annual of a year before registration as beforeClub", () => {
    const years = build({
      registeredAt: "2026-02-01T00:00:00.000Z",
      quarterly: [quarterly({ year: 2024, quarter: 4, status: "finalized" })],
    });

    const y2024 = years.find((year) => year.year === 2024);
    expect(y2024?.cells.at(-1)).toMatchObject({ state: "beforeClub" });
    expect(y2024?.cells[0]).toMatchObject({ state: "beforeClub" });
    expect(y2024?.cells[3]).toMatchObject({ state: "closed" });
  });

  describe("per section", () => {
    const monthlyOf = (
      sections: { id: number; created: string; active?: boolean }[],
      reports: { section: number; year: number; month: number }[] = [],
    ): ClubMonthlyReports => ({
      sections: sections.map((section) => ({
        club_section_id: section.id,
        active: section.active ?? true,
        created_at: section.created,
      })),
      reports: reports.map((report) => ({
        monthly_report_id: `m-${report.section}-${report.year}-${report.month}`,
        club_section_id: report.section,
        month: report.month,
        year: report.year,
        status: "submitted",
        generated_at: null,
        submitted_at: null,
        has_club_data: true,
      })),
    });
    const quarter = (id: number, section: number, overrides: Partial<QuarterlyReport> = {}) =>
      quarterly({ quarterly_report_id: id, club_section_id: section, quarter: 3, status: "finalized", ...overrides });
    const q3 = (years: ReturnType<typeof build>) => years[0]?.cells[2];

    it("gives each section its own row in the order of the sections, one report each", () => {
      const years = build({
        sections: [8, 7],
        quarterly: [quarter(30, 7), quarter(31, 8, { status: "draft" })],
      });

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
        monthly: monthlyOf([
          { id: 7, created: "2025-01-02T00:00:00.000Z" },
          { id: 8, created: "2025-01-02T00:00:00.000Z" },
        ]),
      });

      expect(q3(years)?.sections.map((row) => row.state)).toEqual(["report", "missing"]);
    });

    it("says a section did not exist yet in a period that ended before it was created", () => {
      const years = build({
        sections: [7, 8],
        quarterly: [quarter(30, 7)],
        monthly: monthlyOf([
          { id: 7, created: "2025-01-02T00:00:00.000Z" },
          { id: 8, created: "2026-11-02T00:00:00.000Z" },
        ]),
      });

      expect(q3(years)?.sections.map((row) => row.state)).toEqual(["report", "none"]);
    });

    it("keeps a section out of periods that have not started", () => {
      const years = build({
        sections: [7],
        today: "2026-05-10",
        monthly: monthlyOf([{ id: 7, created: "2025-01-02T00:00:00.000Z" }]),
      });

      expect(q3(years)?.sections[0]).toMatchObject({ state: "none" });
    });

    it("notes where a section started inside the period and which monthly reports are missing", () => {
      const created = monthlyOf(
        [{ id: 7, created: "2026-09-10T00:00:00.000Z" }],
        [{ section: 7, year: 2026, month: 9 }],
      );
      expect(q3(build({ sections: [7], quarterly: [quarter(30, 7)], monthly: created }))?.sections[0]?.note).toEqual({
        kind: "only",
        months: [9],
      });

      const since = monthlyOf(
        [{ id: 7, created: "2026-08-10T00:00:00.000Z" }],
        [{ section: 7, year: 2026, month: 8 }, { section: 7, year: 2026, month: 9 }],
      );
      expect(q3(build({ sections: [7], quarterly: [quarter(30, 7)], monthly: since }))?.sections[0]?.note).toEqual({
        kind: "since",
        months: [8],
      });

      const gap = monthlyOf(
        [{ id: 7, created: "2025-01-02T00:00:00.000Z" }],
        [{ section: 7, year: 2026, month: 7 }, { section: 7, year: 2026, month: 9 }],
      );
      expect(q3(build({ sections: [7], quarterly: [quarter(30, 7)], monthly: gap }))?.sections[0]?.note).toEqual({
        kind: "missing",
        months: [8],
      });
    });

    it("does not invent rows for sections the viewer cannot see", () => {
      // The club has sections 7 and 8; a club role holding 7 gets only 7 in the
      // reports and in the monthly list.
      const years = build({
        sections: [7, 8],
        quarterly: [quarter(30, 7)],
        monthly: monthlyOf([{ id: 7, created: "2025-01-02T00:00:00.000Z" }]),
      });

      expect(q3(years)?.sections.map((row) => row.sectionId)).toEqual([7]);
    });

    it("keeps a report row of a section the club payload does not list", () => {
      const years = build({ sections: [7], quarterly: [quarter(30, 9, { club_section: { club_section_id: 9, club_type: { name: "Guías Mayores" } } })] });

      expect(q3(years)?.sections).toEqual([
        expect.objectContaining({ sectionId: 9, fallbackName: "Guías Mayores", state: "report" }),
      ]);
    });
  });
});
