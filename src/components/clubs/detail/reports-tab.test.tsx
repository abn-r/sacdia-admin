import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const downloadMock = vi.hoisted(() => vi.fn());
const monthlyDownloadMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/reports", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/reports")>()),
  triggerClubReportPdfDownload: downloadMock,
  triggerClubMonthlyReportPdfDownload: monthlyDownloadMock,
}));

import messages from "../../../../messages/es.json";
import type { AnnualReport, ClubMonthlyReport, ClubMonthlyReports, QuarterlyReport } from "@/lib/api/reports";
import { ReportsTab } from "./reports-tab";

const TODAY = "2026-12-05";
const REGISTERED = "2025-03-10T12:00:00.000Z";

const annual: AnnualReport = {
  annual_report_id: 31,
  club_id: 4,
  ecclesiastical_year_id: 11,
  ecclesiastical_year: { year_id: 11, start_date: "2025-08-01", end_date: "2026-07-31" },
  status: "finalized",
  finalized_at: "2026-08-05T15:00:00.000Z",
  created_at: "2026-07-02T15:00:00.000Z",
};

const quarterly: QuarterlyReport = {
  quarterly_report_id: 11,
  club_id: 4,
  year: 2026,
  quarter: 2,
  status: "draft",
  created_at: "2026-07-02T15:00:00.000Z",
};

function renderTab(props: Partial<React.ComponentProps<typeof ReportsTab>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ReportsTab
        annualReports={[annual]}
        quarterlyReports={[quarterly]}
        today={TODAY}
        registeredAt={REGISTERED}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

function yearSection(year: number) {
  return screen.getByRole("heading", { level: 2, name: String(year) }).closest("section") as HTMLElement;
}

describe("ReportsTab", () => {
  afterEach(() => {
    cleanup();
    downloadMock.mockReset();
    monthlyDownloadMock.mockReset();
  });

  it("draws one section per year, from the current one down to the registration year", () => {
    renderTab();

    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(["2026", "2025"]);
    expect(screen.getByText("Año en curso")).toBeInTheDocument();
    expect(screen.getByText(/El club se registró el/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows T1-T4 and Anual in every year", () => {
    renderTab();

    for (const year of [2026, 2025]) {
      const section = within(yearSection(year));
      for (const label of ["T1", "T2", "T3", "T4", "Anual"]) {
        expect(section.getByText(label)).toBeInTheDocument();
      }
    }
  });

  it("marks a finalized report as closed with its date and an open one as in progress", () => {
    renderTab();

    const closed = within(yearSection(2025));
    expect(closed.getByText("Cerrado")).toBeInTheDocument();
    expect(closed.getByText(/^Cerrado el /)).toBeInTheDocument();

    const open = within(yearSection(2026));
    expect(open.getByText("En curso")).toBeInTheDocument();
    expect(open.getByText("Se actualiza cada día")).toBeInTheDocument();
  });

  it("says a period has not started yet or has no report", () => {
    renderTab({ annualReports: [], quarterlyReports: [], today: "2026-05-10" });

    const y2026 = within(yearSection(2026));
    expect(y2026.getAllByText("Aún no empieza")).toHaveLength(2); // T3 and T4
    expect(y2026.getAllByText("Sin informe").length).toBeGreaterThan(0);
  });

  it("says a period ended before the club was registered", () => {
    renderTab({ annualReports: [], quarterlyReports: [], registeredAt: "2025-06-15T00:00:00Z" });

    expect(within(yearSection(2025)).getAllByText("Antes del registro")).toHaveLength(1); // T1 only
  });

  it("names the open reports in the lead sentence", () => {
    renderTab();

    expect(screen.getByText("T2 2026 sigue en curso.")).toBeInTheDocument();
    expect(screen.getByText(/Se recalculan cada día/)).toBeInTheDocument();
  });

  it("joins several open reports in the lead sentence", () => {
    renderTab({
      quarterlyReports: [
        quarterly,
        { ...quarterly, quarterly_report_id: 12, quarter: 3 },
      ],
    });

    expect(screen.getByText(/T2 2026 y T3 2026 siguen en curso\./)).toBeInTheDocument();
  });

  it("links each period with a report to its detail, scoped to the club", () => {
    renderTab({ canOpenReports: true, clubId: 4 });

    expect(screen.getByRole("link", { name: "Abrir Anual 2025" })).toHaveAttribute(
      "href",
      "/dashboard/reports/annual/31?club=4",
    );
    expect(screen.getByRole("link", { name: "Abrir T2 2026" })).toHaveAttribute(
      "href",
      "/dashboard/reports/quarterly/11?club=4",
    );
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("does not link periods when the user cannot open reports", () => {
    renderTab({ canOpenReports: false });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("lets the district pastor download the PDF through the club route", async () => {
    downloadMock.mockResolvedValue(undefined);
    renderTab({ canOpenReports: false, canDownloadReports: true, clubId: 4 });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Como pastor, cada informe se descarga en PDF.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Descargar Anual 2025" }));
    expect(downloadMock).toHaveBeenCalledWith(4, "annual", 31);
    await userEvent.click(screen.getByRole("button", { name: "Descargar T2 2026" }));
    expect(downloadMock).toHaveBeenCalledWith(4, "quarterly", 11);
  });

  it("offers no download to someone who opens the report screens", () => {
    renderTab({ canOpenReports: true, canDownloadReports: true, clubId: 4 });

    expect(screen.queryByRole("button", { name: /^Descargar/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Como pastor, cada informe se descarga en PDF.")).not.toBeInTheDocument();
  });

  it("shows an inline error above the calendar when only one list failed", () => {
    renderTab({ annualReports: [], annualReportsError: true });

    expect(screen.getByText(/No se pudieron cargar los informes anuales/)).toBeInTheDocument();
    expect(screen.queryByText(/No se pudieron cargar los informes trimestrales/)).not.toBeInTheDocument();
    // The other list still renders in the calendar.
    expect(within(yearSection(2026)).getByText("En curso")).toBeInTheDocument();
  });

  it("shows only the error, with no calendar, when both lists failed", () => {
    renderTab({
      annualReports: [],
      quarterlyReports: [],
      annualReportsError: true,
      quarterlyReportsError: true,
    });

    expect(screen.getByText("No pudimos cargar los informes del club.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "2026" })).not.toBeInTheDocument();
  });

  it("keeps drawing the calendar, with gaps, when the club has no reports", () => {
    renderTab({ annualReports: [], quarterlyReports: [] });

    expect(screen.queryByText("Sin informes")).not.toBeInTheDocument();
    expect(within(yearSection(2026)).getAllByText("Sin informe").length).toBeGreaterThan(0);
  });

  describe("monthly band", () => {
    function monthly(month: number, status: string, hasClubData = true): ClubMonthlyReport {
      return {
        monthly_report_id: `m-${month}`,
        club_section_id: 7,
        month,
        year: 2026,
        status,
        generated_at: status === "draft" ? null : "2026-06-05T23:00:00.000Z",
        submitted_at: status === "submitted" ? "2026-06-05T23:00:00.000Z" : null,
        has_club_data: hasClubData,
      };
    }

    const monthlyReports: ClubMonthlyReports = {
      sections: [{ club_section_id: 7, active: true, created_at: "2026-01-02T00:00:00.000Z" }],
      reports: [
        ...[1, 2, 3, 4, 6, 7, 8, 9, 10].map((month) => monthly(month, "submitted")),
        monthly(5, "submitted", false),
        monthly(11, "draft"),
      ],
    };
    const sections = [{ sectionId: 7, name: "Conquistadores", logoSrc: null }];

    it("draws a chip per month under the year and sums up the section", () => {
      renderTab({ monthlyReports, sections });

      const year = within(yearSection(2026));
      expect(year.getByRole("group", { name: "Informes mensuales de 2026" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, enero 2026: entregado con datos del club" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, mayo 2026: entregado sin datos del club" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, noviembre 2026: en captura" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, diciembre 2026: mes en curso" })).toBeInTheDocument();
      expect(year.getByText(/de 10 entregados/)).toHaveTextContent("10 de 10 entregados · 1 sin datos del club");
      // The section did not exist in 2025: no band there.
      expect(within(yearSection(2025)).queryByRole("group")).not.toBeInTheDocument();
      expect(screen.getByRole("list", { name: "Estados de los informes mensuales" })).toBeInTheDocument();
    });

    it("opens the monthly report detail with the report list screen", () => {
      renderTab({ monthlyReports, sections, canOpenMonthly: true });

      expect(
        screen.getByRole("link", { name: "Abrir Conquistadores, marzo 2026: entregado con datos del club" }),
      ).toHaveAttribute("href", "/dashboard/reports/m-3");
    });

    it("lets the pastor download a delivered month, never a draft", async () => {
      renderTab({ monthlyReports, sections, canDownloadReports: true, clubId: 4 });

      await userEvent.click(
        screen.getByRole("button", { name: "Descargar Conquistadores, junio 2026: entregado con datos del club" }),
      );
      expect(monthlyDownloadMock).toHaveBeenCalledWith(4, "m-6");
      expect(
        screen.queryByRole("button", { name: /noviembre 2026/ }),
      ).not.toBeInTheDocument();
    });

    it("says which months were never closed", () => {
      renderTab({
        monthlyReports: { ...monthlyReports, reports: monthlyReports.reports.filter((r) => r.month !== 4) },
        sections,
      });

      expect(screen.getByText("Falta cerrar el mensual de abril 2026 de Conquistadores.")).toBeInTheDocument();
      expect(within(yearSection(2026)).getByText(/de 10 entregados/)).toHaveTextContent(
        "9 de 10 entregados · Falta abril",
      );
    });

    it("warns inline when the monthly list failed and keeps the calendar", () => {
      renderTab({ monthlyReportsError: true, sections });

      expect(screen.getByText("No pudimos cargar los informes mensuales.")).toBeInTheDocument();
      expect(within(yearSection(2026)).getByText("T1")).toBeInTheDocument();
    });
  });
});
