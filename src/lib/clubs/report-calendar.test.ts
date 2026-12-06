import { describe, expect, it } from "vitest";
import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";
import { buildReportCalendar } from "./report-calendar";

const annual = (overrides: Partial<AnnualReport> = {}): AnnualReport => ({
  annual_report_id: 31,
  club_id: 4,
  ecclesiastical_year_id: 11,
  ecclesiastical_year: { year_id: 11, start_date: "2025-08-01", end_date: "2026-07-31" },
  status: "finalized",
  created_at: "2026-07-02T15:00:00.000Z",
  ...overrides,
});

const quarterly = (overrides: Partial<QuarterlyReport> = {}): QuarterlyReport => ({
  quarterly_report_id: 11,
  club_id: 4,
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

    expect(year?.cells[0]).toMatchObject({ state: "closed", id: 10, closedAt: "2026-04-03T10:00:00.000Z" });
    expect(year?.cells[1]).toMatchObject({ state: "open", id: 11, closedAt: null });
  });

  it("keys the annual report by the year its ecclesiastical year starts", () => {
    const years = build({ annual: [annual()], registeredAt: "2025-01-10T00:00:00.000Z" });

    const y2026 = years.find((year) => year.year === 2026);
    const y2025 = years.find((year) => year.year === 2025);
    expect(y2025?.cells.at(-1)).toMatchObject({
      kind: "annual",
      id: 31,
      state: "closed",
      start: "2025-08-01",
      end: "2026-07-31",
    });
    expect(y2026?.cells.at(-1)).toMatchObject({ id: null, state: "missing" });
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
});
