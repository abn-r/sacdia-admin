import { describe, expect, it } from "vitest";
import type { ClubDelivery, ClubDeliveryMonth } from "@/lib/api/reports-delivery";
import { buildMonthlyBand } from "@/lib/clubs/monthly-band";
import type { CalendarYear } from "@/lib/clubs/report-calendar";

function month(
  year: number,
  value: number,
  state: ClubDeliveryMonth["state"],
  overrides: Partial<ClubDeliveryMonth> = {},
): ClubDeliveryMonth {
  return {
    year,
    month: value,
    state,
    capture_kind: null,
    late_reason: null,
    delivered_at: null,
    days_late: 0,
    cut_at: `${year}-${String(value).padStart(2, "0")}-28T23:00:00.000Z`,
    monthly_report_id: null,
    status: null,
    has_club_data: false,
    ...overrides,
  };
}

const yearRef = (id: number, start: string, end: string) => ({
  year_id: id,
  label: start.slice(0, 4),
  start_date: start,
  end_date: end,
  active: true,
});

const Y2026: CalendarYear = { id: 11, start_date: "2026-01-01", end_date: "2026-12-31" };

function delivery(sections: { id: number; months: ClubDeliveryMonth[] }[], year = Y2026): ClubDelivery {
  return {
    club_id: 12,
    as_of: "2026-12-14T18:00:00.000Z",
    years: [
      {
        ecclesiastical_year: yearRef(year.id, year.start_date, year.end_date),
        sections: sections.map((section) => ({ club_section_id: section.id, club_type: null, months: section.months })),
      },
    ],
  };
}

describe("buildMonthlyBand", () => {
  it("shows the backend states and only the months each section owes", () => {
    // Estella: Conquistadores owe Jul–Dec, Aventureros only November (pending
    // enrollment with a report), Guías Mayores nothing.
    const [year] = buildMonthlyBand({
      data: delivery([
        {
          id: 1,
          months: [
            ...[7, 8, 9, 10].map((m) =>
              month(2026, m, "empty", { monthly_report_id: `r-1-${m}`, status: "submitted" }),
            ),
            month(2026, 11, "empty", { monthly_report_id: "r-1-11", status: "submitted" }),
            month(2026, 12, "capture", { capture_kind: "not_opened" }),
          ],
        },
        {
          id: 2,
          months: [
            month(2026, 11, "late", { monthly_report_id: "r-2-11", status: "draft", late_reason: "enrollment_pending" }),
          ],
        },
        { id: 3, months: [] },
      ]),
      sectionOrder: [3, 2, 1],
      years: [Y2026],
      today: "2026-12-14",
    });

    expect(year.rows.map((row) => row.sectionId)).toEqual([2, 1]);
    const [aventureros, conquistadores] = year.rows;
    expect(aventureros.months.map((chip) => chip.state)).toEqual([
      ...Array(10).fill("none"),
      "late",
      "none",
    ]);
    expect(aventureros).toMatchObject({ expected: 1, delivered: 0, late: [{ year: 2026, month: 11 }] });
    expect(aventureros.months[10]).toMatchObject({ reportId: "r-2-11", hasPdf: false });

    expect(conquistadores.months.slice(0, 6).every((chip) => chip.state === "none")).toBe(true);
    expect(conquistadores.months[6]).toMatchObject({ state: "empty", reportId: "r-1-7", hasPdf: true });
    expect(conquistadores.months[11].state).toBe("capture");
    expect(conquistadores).toMatchObject({ expected: 5, delivered: 5, empty: 5, late: [], capturing: [] });

    const late = year.rows.flatMap((row) => row.late);
    expect(late).toEqual([{ year: 2026, month: 11 }]);
  });

  it("maps closed undelivered and upcoming months without counting them", () => {
    const [year] = buildMonthlyBand({
      data: delivery([
        {
          id: 1,
          months: [
            month(2026, 1, "closed_undelivered", { monthly_report_id: "r-1", status: "closed_undelivered" }),
            month(2026, 2, "delivered", { monthly_report_id: "r-2", status: "submitted", has_club_data: true }),
            month(2026, 3, "capture", { capture_kind: "with_data" }),
            month(2026, 4, "capture"),
            month(2026, 5, "not_started"),
          ],
        },
      ]),
      sectionOrder: [1],
      years: [Y2026],
      today: "2026-04-03",
    });
    const row = year.rows[0];
    expect(row.months.slice(0, 6).map((chip) => chip.state)).toEqual([
      "closedUndelivered",
      "delivered",
      "capture",
      "capture",
      "future",
      "none",
    ]);
    expect(row).toMatchObject({ expected: 1, delivered: 1, closedUndelivered: 1 });
    expect(row.capturing).toEqual([{ year: 2026, month: 3 }]);
  });

  it("follows the ecclesiastical year's own months and skips years without delivery", () => {
    const octSep: CalendarYear = { id: 20, start_date: "2025-10-01", end_date: "2026-09-30" };
    const [year, other] = buildMonthlyBand({
      data: delivery([{ id: 1, months: [month(2025, 10, "delivered", { status: "submitted" })] }], octSep),
      sectionOrder: [1],
      years: [octSep, Y2026],
      today: "2026-02-10",
    });
    expect(year.rows[0].months.map((chip) => chip.month)).toEqual([10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(year.rows[0].months[0]).toMatchObject({ year: 2025, state: "delivered" });
    expect(other).toEqual({ yearId: 11, rows: [] });
  });
});
