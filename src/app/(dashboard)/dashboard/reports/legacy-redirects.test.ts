import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock, notFoundMock, getMonthlyReportMock, getQuarterlyMock, getAnnualMock } = vi.hoisted(() => ({
  redirectMock: vi.fn(),
  notFoundMock: vi.fn(),
  getMonthlyReportMock: vi.fn(),
  getQuarterlyMock: vi.fn(),
  getAnnualMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: redirectMock, notFound: notFoundMock }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn().mockResolvedValue({}) }));
vi.mock("@/lib/api/monthly-reports", () => ({ getMonthlyReport: getMonthlyReportMock }));
vi.mock("@/lib/api/reports", () => ({ getAdminQuarterlyReport: getQuarterlyMock, getAdminAnnualReport: getAnnualMock }));

import SupervisionRedirect from "./supervision/page";
import MonthlyReportRedirect from "./[reportId]/page";
import QuarterlyReportRedirect from "./quarterly/[id]/page";
import AnnualReportRedirect from "./annual/[id]/page";

describe("old report URLs", () => {
  beforeEach(() => {
    redirectMock.mockReset();
    redirectMock.mockImplementation((url: string) => {
      throw new Error(`NEXT_REDIRECT ${url}`);
    });
    notFoundMock.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
  });

  it("/reports/supervision lands on the monthly board", () => {
    expect(() => SupervisionRedirect()).toThrow("NEXT_REDIRECT /dashboard/reports");
  });

  it("a monthly report id lands on its section and month", async () => {
    getMonthlyReportMock.mockResolvedValue({ year: 2026, month: 3, club_enrollment: { club_section_id: 41 } });
    await expect(MonthlyReportRedirect({ params: Promise.resolve({ reportId: "abc" }) })).rejects.toThrow(
      "NEXT_REDIRECT /dashboard/reports/sections/41/monthly/2026-03",
    );
  });

  it("a quarterly report id lands on its ecclesiastical quarter", async () => {
    getQuarterlyMock.mockResolvedValue({ club_section_id: 41, ecclesiastical_year_id: 4, quarter: 2 });
    await expect(QuarterlyReportRedirect({ params: Promise.resolve({ id: "9" }) })).rejects.toThrow(
      "NEXT_REDIRECT /dashboard/reports/sections/41/quarterly/4-t2",
    );
  });

  it("an annual report id lands on its year", async () => {
    getAnnualMock.mockResolvedValue({ club_section_id: 41, ecclesiastical_year_id: 4 });
    await expect(AnnualReportRedirect({ params: Promise.resolve({ id: "9" }) })).rejects.toThrow(
      "NEXT_REDIRECT /dashboard/reports/sections/41/annual/4",
    );
  });
});
