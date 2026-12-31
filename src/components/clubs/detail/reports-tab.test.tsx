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
import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";
import type { ClubDelivery, ClubDeliveryMonth } from "@/lib/api/reports-delivery";
import type { CalendarYear } from "@/lib/clubs/report-calendar";
import { ReportsTab } from "./reports-tab";

const TODAY = "2026-12-05";
const REGISTERED = "2025-03-10T12:00:00.000Z";

const YEARS: CalendarYear[] = [
  { id: 10, start_date: "2025-01-01", end_date: "2025-12-31" },
  { id: 11, start_date: "2026-01-01", end_date: "2026-12-31" },
  { id: 12, start_date: "2027-01-01", end_date: "2027-12-31" },
];

const annual: AnnualReport = {
  annual_report_id: 31,
  club_id: 4,
  club_section_id: 7,
  ecclesiastical_year_id: 10,
  ecclesiastical_year: { year_id: 10, start_date: "2025-01-01", end_date: "2025-12-31" },
  status: "finalized",
  finalized_at: "2026-01-05T15:00:00.000Z",
  created_at: "2025-12-02T15:00:00.000Z",
};

const quarterly: QuarterlyReport = {
  quarterly_report_id: 11,
  club_id: 4,
  club_section_id: 7,
  year: 2026,
  ecclesiastical_year_id: 11,
  quarter: 2,
  status: "draft",
  created_at: "2026-07-02T15:00:00.000Z",
};

type OwedMonth = {
  month: number;
  state?: ClubDeliveryMonth["state"];
  status?: string | null;
  hasClubData?: boolean;
};

/** The club delivery the backend sends: per year, only the months each section owes. */
function deliveryOf(years: Record<number, Record<number, OwedMonth[]>>): ClubDelivery {
  return {
    club_id: 4,
    as_of: "2026-12-05T18:00:00.000Z",
    years: Object.entries(years).map(([yearId, sections]) => {
      const bounds = YEARS.find((year) => year.id === Number(yearId))!;
      const calendarYear = Number(bounds.start_date.slice(0, 4));
      return {
        ecclesiastical_year: {
          year_id: Number(yearId),
          label: String(calendarYear),
          start_date: bounds.start_date,
          end_date: bounds.end_date,
          active: true,
        },
        sections: Object.entries(sections).map(([sectionId, months]) => ({
          club_section_id: Number(sectionId),
          club_type: null,
          months: months.map(({ month, state = "delivered", status = "submitted", hasClubData = true }) => ({
            year: calendarYear,
            month,
            state,
            capture_kind: null,
            late_reason: null,
            delivered_at: null,
            days_late: 0,
            cut_at: `${calendarYear}-${String(month).padStart(2, "0")}-28T23:00:00.000Z`,
            monthly_report_id: status ? `m-${month}` : null,
            status,
            has_club_data: hasClubData,
          })),
        })),
      };
    }),
  };
}

const ALL_MONTHS = Array.from({ length: 12 }, (_, index) => ({ month: index + 1 }));

const CONQUISTADORES = { sectionId: 7, name: "Conquistadores", logoSrc: null };
const AVENTUREROS = { sectionId: 8, name: "Aventureros", logoSrc: null };

function renderTab(props: Partial<React.ComponentProps<typeof ReportsTab>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ReportsTab
        years={YEARS}
        annualReports={[annual]}
        quarterlyReports={[quarterly]}
        today={TODAY}
        registeredAt={REGISTERED}
        sections={[CONQUISTADORES]}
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

  it("draws one section per ecclesiastical year, from the current one down to the registration year", () => {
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

    expect(screen.getByText("T2 2026 · abr – jun sigue en curso.")).toBeInTheDocument();
    expect(screen.getByText(/Se recalculan cada día/)).toBeInTheDocument();
  });

  it("joins several open reports in the lead sentence", () => {
    renderTab({
      quarterlyReports: [
        quarterly,
        { ...quarterly, quarterly_report_id: 12, quarter: 3 },
      ],
    });

    expect(screen.getByText(/T2 2026 · abr – jun y T3 2026 · jul – sep siguen en curso\./)).toBeInTheDocument();
  });

  it("counts quarters from the start of a year that runs October to September", () => {
    renderTab({
      years: [{ id: 20, start_date: "2025-10-01", end_date: "2026-09-30" }],
      annualReports: [],
      quarterlyReports: [{ ...quarterly, ecclesiastical_year_id: 20, year: 2025, quarter: 1 }],
      registeredAt: "2025-10-02T00:00:00.000Z",
      today: "2026-02-10",
    });

    expect(screen.getByRole("heading", { level: 2, name: "2025–2026" })).toBeInTheDocument();
    expect(screen.getByText("T1 2025–2026 · oct – dic sigue en curso.")).toBeInTheDocument();
    expect(screen.getByText("Oct – Dic")).toBeInTheDocument();
  });

  it("links each owed period to the section's report page by ecclesiastical year", () => {
    renderTab({ canOpenReports: true, clubId: 4 });

    expect(screen.getByRole("link", { name: "Abrir Conquistadores, Anual 2025" })).toHaveAttribute(
      "href",
      "/dashboard/reports/sections/7/annual/10",
    );
    expect(screen.getByRole("link", { name: "Abrir Conquistadores, T2 2026 · abr – jun" })).toHaveAttribute(
      "href",
      "/dashboard/reports/sections/7/quarterly/11-t2",
    );
    // A missing report still opens its page, which says what is owed.
    expect(screen.getByRole("link", { name: "Abrir Conquistadores, T1 2026 · ene – mar" })).toHaveAttribute(
      "href",
      "/dashboard/reports/sections/7/quarterly/11-t1",
    );
  });

  it("does not link a period that ended before the club existed", () => {
    renderTab({ canOpenReports: true, registeredAt: "2025-06-15T00:00:00Z" });

    expect(screen.queryByRole("link", { name: /T1 2025/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /T2 2025/ })).toBeInTheDocument();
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
    await userEvent.click(screen.getByRole("button", { name: "Descargar Conquistadores, Anual 2025" }));
    expect(downloadMock).toHaveBeenCalledWith(4, "annual", 31);
    await userEvent.click(screen.getByRole("button", { name: "Descargar Conquistadores, T2 2026 · abr – jun" }));
    expect(downloadMock).toHaveBeenCalledWith(4, "quarterly", 11);
  });

  it("offers no download to someone who opens the report screens", () => {
    renderTab({ canOpenReports: true, canDownloadReports: true, clubId: 4 });

    expect(screen.queryByRole("button", { name: /^Descargar/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Como pastor, cada informe se descarga en PDF.")).not.toBeInTheDocument();
  });

  describe("per section", () => {
    const sections = [CONQUISTADORES, AVENTUREROS];
    const T3_2025 = "T3 2025 · jul – sep";
    const q3 = (overrides: Partial<QuarterlyReport>): QuarterlyReport => ({
      ...quarterly,
      quarter: 3,
      year: 2025,
      ecclesiastical_year_id: 10,
      ...overrides,
    });
    const rowsOf = (period: string) => {
      const list = within(yearSection(2025)).getByRole("list", { name: `Secciones de ${period}` });
      return within(list).getAllByRole("listitem");
    };

    it("lists a row per section under a period with one shared state chip", () => {
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [
          q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" }),
          q3({ quarterly_report_id: 22, club_section_id: 8, status: "draft" }),
        ],
        canOpenReports: true,
        clubId: 4,
      });

      const rows = rowsOf(T3_2025);
      expect(rows.map((row) => row.textContent)).toEqual(["Conquistadores", "Aventureros"]);
      expect(
        within(rows[0] as HTMLElement).getByRole("link", { name: `Abrir Conquistadores, ${T3_2025}` }),
      ).toHaveAttribute("href", "/dashboard/reports/sections/7/quarterly/10-t3");
      expect(
        within(rows[1] as HTMLElement).getByRole("link", { name: `Abrir Aventureros, ${T3_2025}` }),
      ).toHaveAttribute("href", "/dashboard/reports/sections/8/quarterly/10-t3");
      // One chip for the period: a draft among the reports keeps it open.
      const cell = rows[0]?.closest("div") as HTMLElement;
      expect(within(cell).getAllByText("En curso")).toHaveLength(1);
      expect(within(cell).queryByText("Cerrado")).not.toBeInTheDocument();
      expect(screen.getByText(/Cada sección tiene sus propios trimestrales y anual\./)).toBeInTheDocument();
    });

    it("opens a missing section report and shows one that owes nothing in the period as a dash", () => {
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" })],
        monthlyDelivery: deliveryOf({ 10: { 7: ALL_MONTHS, 8: [{ month: 11 }] } }),
        canOpenReports: true,
        clubId: 4,
      });

      const rows = rowsOf(T3_2025);
      expect(within(rows[0] as HTMLElement).getByRole("link")).toBeInTheDocument();
      expect(within(rows[1] as HTMLElement).queryByRole("link")).not.toBeInTheDocument();
      expect(rows[1]).toHaveTextContent("Aventureros—");

      // It owes months of the period, so it reads "Sin informe".
      cleanup();
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" })],
        monthlyDelivery: deliveryOf({ 10: { 7: ALL_MONTHS, 8: ALL_MONTHS } }),
        canOpenReports: true,
      });
      const missing = rowsOf(T3_2025)[1] as HTMLElement;
      expect(missing).toHaveTextContent("AventurerosSin informe");
      expect(within(missing).getByRole("link")).toHaveAttribute("href", "/dashboard/reports/sections/8/quarterly/10-t3");
    });

    it("notes when a section owes only part of the period", () => {
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [
          q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" }),
          q3({ quarterly_report_id: 22, club_section_id: 8, status: "finalized" }),
        ],
        monthlyDelivery: deliveryOf({ 10: { 7: ALL_MONTHS, 8: [{ month: 9 }, { month: 10 }] } }),
      });

      expect(rowsOf(T3_2025)[1]).toHaveTextContent("Aventurerossolo sep");
      // The annual cell reads from its first owed month.
      const annualList = within(yearSection(2025)).getByRole("list", { name: /Secciones de Anual/ });
      expect(within(annualList).getAllByRole("listitem")).toHaveLength(2);
    });

    it("does not invent rows for sections the viewer cannot see", () => {
      // A club role holding only Conquistadores: the API sends no Aventureros
      // report or monthly row, even though the club payload lists both.
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" })],
        monthlyDelivery: deliveryOf({ 10: { 7: ALL_MONTHS } }),
      });

      expect(screen.queryByText("Aventureros")).not.toBeInTheDocument();
      expect(rowsOf(T3_2025)).toHaveLength(1);
    });

    it("lets the pastor download the report of each section", async () => {
      downloadMock.mockResolvedValue(undefined);
      renderTab({
        sections,
        annualReports: [],
        quarterlyReports: [
          q3({ quarterly_report_id: 21, club_section_id: 7, status: "finalized" }),
          q3({ quarterly_report_id: 22, club_section_id: 8, status: "finalized" }),
        ],
        canDownloadReports: true,
        clubId: 4,
      });

      await userEvent.click(screen.getByRole("button", { name: `Descargar Aventureros, ${T3_2025}` }));
      expect(downloadMock).toHaveBeenCalledWith(4, "quarterly", 22);
    });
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
    const year2026: OwedMonth[] = [
      ...[1, 2, 3, 4, 6, 7, 8, 9, 10].map((month) => ({ month })),
      { month: 5, state: "empty" as const, hasClubData: false },
      { month: 11, state: "late" as const, status: "draft" },
      { month: 12, state: "capture" as const, status: null },
    ].sort((a, b) => a.month - b.month);
    const monthlyDelivery = deliveryOf({ 11: { 7: year2026 } });
    const sections = [{ sectionId: 7, name: "Conquistadores", logoSrc: null }];

    it("draws a chip per month under the year and sums up the section", () => {
      renderTab({ monthlyDelivery, sections });

      const year = within(yearSection(2026));
      expect(year.getByRole("group", { name: "Informes mensuales de 2026" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, enero 2026: Entregado" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, mayo 2026: Entregado sin datos del club" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, noviembre 2026: Atrasado" })).toBeInTheDocument();
      expect(year.getByRole("img", { name: "Conquistadores, diciembre 2026: En captura" })).toBeInTheDocument();
      expect(year.getByText(/de 11 entregados/)).toHaveTextContent("10 de 11 entregados · Atrasado: noviembre");
      // The section owed nothing in 2025: no band there.
      expect(within(yearSection(2025)).queryByRole("group")).not.toBeInTheDocument();
      expect(screen.getByRole("list", { name: "Estados de los informes mensuales" })).toBeInTheDocument();
    });

    it("opens the section's monthly report page with the report list screen", () => {
      renderTab({ monthlyDelivery, sections, canOpenMonthly: true });

      expect(screen.getByRole("link", { name: "Abrir Conquistadores, marzo 2026: Entregado" })).toHaveAttribute(
        "href",
        "/dashboard/reports/sections/7/monthly/2026-03",
      );
    });

    it("shows a month closed undelivered apart, without counting it", () => {
      renderTab({
        monthlyDelivery: deliveryOf({
          11: {
            7: year2026.map((owed) =>
              owed.month === 4 ? { month: 4, state: "closed_undelivered" as const, status: "closed_undelivered" } : owed,
            ),
          },
        }),
        sections,
      });

      expect(screen.getByRole("img", { name: "Conquistadores, abril 2026: Cerrado sin entregar" })).toBeInTheDocument();
      expect(within(yearSection(2026)).getByText(/de 10 entregados/)).toHaveTextContent(
        "9 de 10 entregados · Atrasado: noviembre",
      );
    });

    it("lets the pastor download a delivered month, never a draft", async () => {
      renderTab({ monthlyDelivery, sections, canDownloadReports: true, clubId: 4 });

      await userEvent.click(
        screen.getByRole("button", { name: "Descargar Conquistadores, junio 2026: Entregado" }),
      );
      expect(monthlyDownloadMock).toHaveBeenCalledWith(4, "m-6");
      expect(
        screen.queryByRole("button", { name: /noviembre 2026/ }),
      ).not.toBeInTheDocument();
    });

    it("says which months are late", () => {
      renderTab({ monthlyDelivery, sections });

      expect(screen.getByText("Está atrasado el mensual de noviembre 2026 de Conquistadores.")).toBeInTheDocument();
    });

    it("counts only the months each section owes (Estella)", () => {
      // Conquistadores owe Jul–Dec; Aventureros only November (pending
      // enrollment with a report); Guías Mayores nothing.
      renderTab({
        monthlyDelivery: deliveryOf({
          11: {
            7: [
              ...[7, 8, 9, 10, 11].map((month) => ({ month, state: "empty" as const, hasClubData: false })),
              { month: 12, state: "capture" as const, status: null },
            ],
            8: [{ month: 11, state: "late", status: "draft" }],
            9: [],
          },
        }),
        sections: [...sections, { sectionId: 8, name: "Aventureros", logoSrc: null }, { sectionId: 9, name: "Guías Mayores", logoSrc: null }],
      });

      expect(screen.getByText("Está atrasado el mensual de noviembre 2026 de Aventureros.")).toBeInTheDocument();
      const year = within(yearSection(2026));
      expect(year.queryByText("Guías Mayores")).not.toBeInTheDocument();
      expect(year.queryByRole("img", { name: /Aventureros, junio 2026/ })).not.toBeInTheDocument();
      expect(year.queryByRole("img", { name: /Conquistadores, junio 2026/ })).not.toBeInTheDocument();
      expect(year.queryByText(/falta/)).not.toBeInTheDocument();
    });

    it("warns inline when the monthly list failed and keeps the calendar", () => {
      renderTab({ monthlyReportsError: true, sections });

      expect(screen.getByText("No pudimos cargar los informes mensuales.")).toBeInTheDocument();
      expect(within(yearSection(2026)).getByText("T1")).toBeInTheDocument();
    });
  });
});
