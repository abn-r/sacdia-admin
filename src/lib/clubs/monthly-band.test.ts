import { describe, expect, it } from "vitest";
import type { ClubMonthlyReport, ClubMonthlyReports } from "@/lib/api/reports";
import { buildMonthlyBand } from "@/lib/clubs/monthly-band";

function report(
  sectionId: number,
  year: number,
  month: number,
  status: string,
  hasClubData = true,
): ClubMonthlyReport {
  return {
    monthly_report_id: `r-${sectionId}-${year}-${month}`,
    club_section_id: sectionId,
    month,
    year,
    status,
    generated_at: status === "draft" ? null : `${year}-${String(month).padStart(2, "0")}-28T00:00:00.000Z`,
    submitted_at: status === "submitted" ? `${year}-${String(month).padStart(2, "0")}-28T00:00:00.000Z` : null,
    has_club_data: hasClubData,
  };
}

const base: ClubMonthlyReports = {
  sections: [
    { club_section_id: 1, active: true, created_at: "2025-08-10T00:00:00.000Z" },
    { club_section_id: 2, active: true, created_at: "2026-09-03T00:00:00.000Z" },
  ],
  reports: [],
};

describe("buildMonthlyBand", () => {
  it("marks closed months delivered, split by whether the club captured data", () => {
    const [year] = buildMonthlyBand({
      data: {
        ...base,
        reports: [
          report(1, 2026, 1, "submitted"),
          report(1, 2026, 2, "submitted", false),
          // generated is closed too: the system delivers it on the same run.
          report(1, 2026, 3, "generated"),
        ],
      },
      sectionOrder: [1],
      years: [2026],
      today: "2026-04-20",
    });
    const states = year.rows[0].months.slice(0, 4).map((chip) => chip.state);
    expect(states).toEqual(["delivered", "deliveredBlank", "delivered", "current"]);
    expect(year.rows[0]).toMatchObject({ expected: 3, delivered: 3, blank: 1, missingMonths: [] });
    expect(year.rows[0].months[0]).toMatchObject({ reportId: "r-1-2026-1", hasPdf: true });
  });

  it("keeps the month that just ended in capture and flags older gaps as missing", () => {
    const [year] = buildMonthlyBand({
      data: { ...base, reports: [report(1, 2026, 5, "submitted"), report(1, 2026, 10, "draft")] },
      sectionOrder: [1],
      years: [2026],
      today: "2026-12-03",
    });
    const row = year.rows[0];
    expect(row.months[3].state).toBe("missing");
    expect(row.months[9]).toMatchObject({ state: "capturing", reportId: "r-1-2026-10", hasPdf: false });
    expect(row.months[10].state).toBe("capturing");
    expect(row.months[11].state).toBe("current");
    expect(row.capturingMonths).toEqual([10, 11]);
    expect(row.missingMonths).toEqual([1, 2, 3, 4, 6, 7, 8, 9]);
    expect(row.expected).toBe(9);
  });

  it("says a section did not exist yet before it was created, and leaves future months open", () => {
    const [year2026] = buildMonthlyBand({
      data: base,
      sectionOrder: [1, 2],
      years: [2026],
      today: "2026-10-15",
    });
    const second = year2026.rows.find((row) => row.sectionId === 2);
    expect(second?.months.slice(0, 8).every((chip) => chip.state === "none")).toBe(true);
    expect(second?.months[8].state).toBe("capturing");
    expect(second?.months[9].state).toBe("current");
    expect(second?.months[10].state).toBe("future");
    expect(second?.expected).toBe(0);
  });

  it("skips a year before a section existed and inactive sections without reports", () => {
    const years = buildMonthlyBand({
      data: {
        sections: [
          ...base.sections,
          { club_section_id: 3, active: false, created_at: "2024-01-01T00:00:00.000Z" },
        ],
        reports: [report(3, 2025, 4, "submitted")],
      },
      sectionOrder: [1, 2, 3],
      years: [2025, 2026],
      today: "2026-10-15",
    });
    expect(years[0].rows.map((row) => row.sectionId)).toEqual([1, 3]);
    expect(years[1].rows.map((row) => row.sectionId)).toEqual([1, 2]);
  });

  it("rolls the previous month over the new year", () => {
    const [year] = buildMonthlyBand({
      data: base,
      sectionOrder: [1],
      years: [2025],
      today: "2026-01-04",
    });
    expect(year.rows[0].months[11].state).toBe("capturing");
    expect(year.rows[0].months[10].state).toBe("missing");
  });
});
