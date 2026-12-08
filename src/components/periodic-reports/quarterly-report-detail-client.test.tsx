import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { AdminQuarterlyReport } from "@/lib/api/reports";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const api = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  regenerateQuarterly: vi.fn(),
  downloadQuarterly: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: api.refresh }),
}));

vi.mock("sonner", () => ({ toast: { success: api.toastSuccess, error: api.toastError } }));

vi.mock("@/lib/api/reports", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/reports")>();
  return {
    ...actual,
    regenerateQuarterlyReport: api.regenerateQuarterly,
    triggerQuarterlyReportPdfDownload: api.downloadQuarterly,
  };
});

import { QuarterlyReportDetailClient } from "./quarterly-report-detail-client";

const quarterly: AdminQuarterlyReport = {
  quarterly_report_id: 11,
  club_id: 4,
  club_section_id: 7,
  year: 2026,
  quarter: 2,
  status: "draft",
  auto_generated_at: "2026-07-02T15:00:00.000Z",
  finalized_at: null,
  club: { club_id: 4, name: "Club Águilas", churches: { name: "Iglesia Central" } },
  computed_data: {
    member_count: 18,
    activities: { total: 7 },
    honors: { started: 5, completed: 3 },
    finances: { income: 1200, expenses: 800, balance: 400, total_balance: 2500, transactions: 9 },
    directiva: [{ role: "director", user_id: "u1", name: "Ana García" }],
    monthly_data: {
      months_submitted: 2,
      baptized_this_quarter: 2,
      soul_target: 5,
      youth_council_attendance: 8,
      church_board_attendance: 3,
      camporees_attended: 1,
      months_covered: [
        { year: 2026, month: 4 },
        { year: 2026, month: 5 },
      ],
      planning_meetings: 6,
      parent_meetings: null,
      certificates_delivered: true,
      club_participation_description: [
        { year: 2026, month: 4, text: "Campamento de primavera" },
        { year: 2026, month: 5, text: "Feria misionera" },
      ],
      community_service_description: null,
    },
  },
};

function wrap(node: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      {node}
    </NextIntlClientProvider>,
  );
}

const DEFAULTS = { canRegenerate: true, canDownload: true, today: "2026-06-15" };
const closed: AdminQuarterlyReport = {
  ...quarterly,
  status: "finalized",
  finalized_at: "2026-07-17T03:00:00.000Z",
  finalized_by: null,
};

function row(label: string) {
  return screen.getByText(label).nextElementSibling;
}

async function openRecalculate() {
  await userEvent.click(screen.getByRole("button", { name: "Más acciones del informe" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Recalcular ahora…" }));
}

describe("QuarterlyReportDetailClient", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("renders the hero with title, status, period range and club line", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { level: 1, name: "Trimestral T2 2026" })).toBeInTheDocument();
    expect(screen.getByText("En curso")).toBeInTheDocument();
    expect(screen.getByText("Abril a junio de 2026")).toBeInTheDocument();
    expect(screen.getByText("Club Águilas · Iglesia Central")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar PDF" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recalcular" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Más acciones del informe" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Informe en curso/)).not.toBeInTheDocument();
  });

  it("open report with nothing missing says how many monthly reports it has and shows the month strip", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    expect(screen.getByText("Va con 2 de 3 informes mensuales")).toBeInTheDocument();
    expect(screen.getByText(/Calculado .*2026/)).toBeInTheDocument();

    const strip = screen.getByRole("list", { name: "Informes mensuales del periodo" });
    const items = within(strip).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Abril");
    expect(items[0]).toHaveTextContent("Enviado");
    expect(items[1]).toHaveTextContent("Mayo");
    expect(items[1]).toHaveTextContent("Enviado");
    expect(items[2]).toHaveTextContent("Junio");
    expect(items[2]).toHaveTextContent("Mes en curso");
  });

  it("open report with past months not covered names the missing month", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} today="2026-07-05" />);

    expect(screen.getByText("Falta el informe mensual de junio")).toBeInTheDocument();
    expect(screen.getByText(/Va con 2 de 3 meses transcurridos/)).toBeInTheDocument();
    const items = within(screen.getByRole("list", { name: "Informes mensuales del periodo" })).getAllByRole("listitem");
    expect(items[2]).toHaveTextContent("Sin enviar");
  });

  it("uses the plural form when several months are missing and marks future months", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: { ...quarterly.computed_data, monthly_data: { months_covered: [] } },
        }}
        {...DEFAULTS}
        today="2026-06-15"
      />,
    );

    expect(screen.getByText("Faltan los informes mensuales de abril y mayo")).toBeInTheDocument();
    expect(screen.getByText(/Va con 0 de 2 meses transcurridos/)).toBeInTheDocument();
  });

  it("marks months after today as Por venir", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} today="2026-04-10" />);

    const items = within(screen.getByRole("list", { name: "Informes mensuales del periodo" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Enviado");
    expect(items[2]).toHaveTextContent("Por venir");
  });

  it("shows the KPI strip with target, honors started and a signed result", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    const kpis = within(screen.getByRole("list", { name: "Cifras del periodo" }));
    expect(kpis.getByText("Miembros").nextElementSibling).toHaveTextContent("18");
    expect(kpis.getByText("Actividades").nextElementSibling).toHaveTextContent("7");
    expect(kpis.getByText("Bautizados · blanco").nextElementSibling).toHaveTextContent("2");
    expect(kpis.getByText("Bautizados · blanco").nextElementSibling).toHaveTextContent("de 5");
    expect(kpis.getByText("Especialidades completadas").nextElementSibling).toHaveTextContent("3");
    expect(kpis.getByText("Especialidades completadas").nextElementSibling).toHaveTextContent("de 5 iniciadas");
    expect(kpis.getByText("Resultado del periodo").nextElementSibling).toHaveTextContent(/^\+/);
  });

  it("shows a negative result with a minus sign", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: {
            ...quarterly.computed_data,
            finances: { income: 100, expenses: 350, balance: -250, total_balance: 10, transactions: 2 },
          },
        }}
        {...DEFAULTS}
      />,
    );

    const kpis = within(screen.getByRole("list", { name: "Cifras del periodo" }));
    expect(kpis.getByText("Resultado del periodo").nextElementSibling).toHaveTextContent(/^−/);
  });

  it("shows finances, meetings and directiva cards", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { name: "Finanzas" })).toBeInTheDocument();
    expect(row("Ingresos")).toHaveTextContent("1,200");
    expect(row("Egresos")).toHaveTextContent(/^−/);
    expect(row("Egresos")).toHaveTextContent("800");
    expect(screen.getAllByText("Resultado del periodo").length).toBeGreaterThan(1);
    expect(row("Saldo acumulado al cierre")).toHaveTextContent("2,500");
    expect(row("Movimientos registrados")).toHaveTextContent("9");

    expect(screen.getByRole("heading", { name: "Reuniones y participación" })).toBeInTheDocument();
    expect(row("Reuniones de planeación")).toHaveTextContent("6");
    expect(row("Reuniones con padres")).toHaveTextContent("—");
    expect(row("Asistencias al consejo juvenil")).toHaveTextContent("8");
    expect(row("Asistencias a la junta de iglesia")).toHaveTextContent("3");
    expect(row("Camporees")).toHaveTextContent("1");
    expect(row("Certificados entregados")).toHaveTextContent("Sí");

    expect(screen.getByRole("heading", { name: "Directiva" })).toBeInTheDocument();
    expect(screen.getByText("Ana García")).toBeInTheDocument();
    expect(screen.getByText("Director")).toBeInTheDocument();
  });

  it("shows No when certificates were not delivered", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: {
            ...quarterly.computed_data,
            monthly_data: { ...quarterly.computed_data?.monthly_data, certificates_delivered: false },
          },
        }}
        {...DEFAULTS}
      />,
    );

    expect(row("Certificados entregados")).toHaveTextContent("No");
  });

  it("narrative lists only entries with text, with the month name as term", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { name: "Lo que contó la sección" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Participación en la iglesia" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Servicio a la comunidad" })).not.toBeInTheDocument();
    expect(screen.getByText("Campamento de primavera")).toBeInTheDocument();
    expect(screen.getByText("Feria misionera")).toBeInTheDocument();
    expect(screen.getByText("Abril", { selector: "dt" })).toBeInTheDocument();
    expect(screen.getByText("Mayo", { selector: "dt" })).toBeInTheDocument();
  });

  it("narrative says so when no monthly report has text", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: {
            ...quarterly.computed_data,
            monthly_data: {
              months_covered: [{ year: 2026, month: 4 }],
              club_participation_description: [{ year: 2026, month: 4, text: "   " }],
              community_service_description: null,
            },
          },
        }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Ningún informe mensual del periodo trae texto.")).toBeInTheDocument();
  });

  it("does not crash on old rows without monthly_data", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: { member_count: 3, finances: { balance: 10, total_balance: null } },
        }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Va con 0 de 2 meses transcurridos.", { exact: false })).toBeInTheDocument();
    expect(row("Reuniones de planeación")).toHaveTextContent("—");
    expect(screen.getByText("Ningún informe mensual del periodo trae texto.")).toBeInTheDocument();
  });

  it("shows an empty state when there is no computed data", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{ ...quarterly, auto_generated_at: null, computed_data: null }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Este informe todavía no tiene datos calculados.")).toBeInTheDocument();
    expect(screen.getByText("Sin calcular")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Cifras del periodo" })).not.toBeInTheDocument();
  });

  it("shows a closed report as Cerrado with its closing date and the months it was calculated with", () => {
    wrap(<QuarterlyReportDetailClient report={closed} {...DEFAULTS} />);

    expect(screen.getAllByText("Cerrado").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Cerrado el .*2026/)).toBeInTheDocument();
    expect(screen.getByText(/Se calculó con 2 de 3 informes mensuales/)).toBeInTheDocument();
    expect(screen.queryByText(/Informe cerrado:/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar PDF" })).toBeInTheDocument();
  });

  it("shows translated directiva role names and falls back for unknown roles", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{
          ...quarterly,
          computed_data: {
            ...quarterly.computed_data,
            directiva: [
              { role: "director", user_id: "u1", name: "Ana" },
              { role: "deputy-director", user_id: "u2", name: "Beto" },
              { role: "custom-role", user_id: "u5", name: "Eva" },
            ],
          },
        }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Director")).toBeInTheDocument();
    expect(screen.getByText("Subdirector")).toBeInTheDocument();
    expect(screen.getByText("Custom Role")).toBeInTheDocument();
    expect(screen.queryByText("deputy-director")).not.toBeInTheDocument();
  });

  it("shows the empty directiva text", () => {
    wrap(
      <QuarterlyReportDetailClient
        report={{ ...quarterly, computed_data: { ...quarterly.computed_data, directiva: [] } }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("El club no tiene directiva registrada en este periodo.")).toBeInTheDocument();
  });

  it("hides the actions menu for non-admins and the PDF without reports:download", () => {
    wrap(<QuarterlyReportDetailClient report={closed} canRegenerate={false} canDownload={false} today="2026-12-05" />);

    expect(screen.queryByRole("button", { name: "Más acciones del informe" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Descargar PDF" })).not.toBeInTheDocument();
  });

  it("offers no menu on an open report even to admins", () => {
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    expect(screen.queryByRole("button", { name: "Más acciones del informe" })).not.toBeInTheDocument();
  });

  it("asks for confirmation before recalculating a closed report and only then calls the API", async () => {
    api.regenerateQuarterly.mockResolvedValue({ ...closed });
    wrap(<QuarterlyReportDetailClient report={closed} {...DEFAULTS} />);

    await openRecalculate();

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("¿Recalcular este informe cerrado?");
    expect(dialog).toHaveTextContent("Club Águilas · Trimestral T2 2026");
    expect(api.regenerateQuarterly).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Recalcular informe" }));

    await waitFor(() => expect(api.regenerateQuarterly).toHaveBeenCalledWith(11));
    await waitFor(() => expect(api.toastSuccess).toHaveBeenCalledWith("Datos recalculados."));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Trimestral T2 2026");
  });

  it("does not recalculate when the confirmation is cancelled", async () => {
    wrap(<QuarterlyReportDetailClient report={closed} {...DEFAULTS} />);

    await openRecalculate();
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.regenerateQuarterly).not.toHaveBeenCalled();
  });

  it("downloads the PDF", async () => {
    api.downloadQuarterly.mockResolvedValue(undefined);
    wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

    fireEvent.click(screen.getByRole("button", { name: "Descargar PDF" }));
    await waitFor(() => expect(api.downloadQuarterly).toHaveBeenCalledWith(11));
  });

  describe("per section", () => {
    const sectionReport: AdminQuarterlyReport = {
      ...quarterly,
      club_section: { club_section_id: 7, club_type: { name: "Conquistadores" } },
      computed_data: {
        ...quarterly.computed_data,
        section: { club_section_id: 7, club_type_id: 2, name: "Conquistadores" },
        months_applicable: [
          { year: 2026, month: 5 },
          { year: 2026, month: 6 },
        ],
        finances: { opening_balance: 300, income: 1200, expenses: 800, balance: 400, total_balance: 700, transactions: 9 },
      },
    };
    const options = [
      { reportId: 11, sectionId: 7, name: "Conquistadores", logoSrc: null },
      { reportId: 12, sectionId: 8, name: "Aventureros", logoSrc: null },
    ];

    it("names the section in the header", () => {
      wrap(<QuarterlyReportDetailClient report={sectionReport} {...DEFAULTS} />);

      expect(screen.getByText("Conquistadores")).toBeInTheDocument();
    });

    it("says the finances are the section's own movements", () => {
      wrap(<QuarterlyReportDetailClient report={sectionReport} {...DEFAULTS} />);

      expect(screen.getByText("Solo movimientos de Conquistadores")).toBeInTheDocument();
    });

    it("hides the section switcher when the club has a single section", () => {
      wrap(<QuarterlyReportDetailClient report={sectionReport} sectionOptions={[options[0]!]} {...DEFAULTS} />);
      expect(screen.queryByRole("navigation", { name: "Sección del informe" })).not.toBeInTheDocument();
    });

    it("links the sibling reports and keeps the club trail", () => {
      wrap(
        <QuarterlyReportDetailClient report={sectionReport} sectionOptions={options} fromClubId={4} {...DEFAULTS} />,
      );

      const nav = screen.getByRole("navigation", { name: "Sección del informe" });
      expect(within(nav).getByRole("link", { name: "Conquistadores" })).toHaveAttribute("aria-current", "page");
      expect(within(nav).getByRole("link", { name: "Aventureros" })).toHaveAttribute(
        "href",
        "/dashboard/reports/quarterly/12?club=4",
      );
    });

    it("reads No aplica for months the section did not exist in and does not count them", () => {
      wrap(<QuarterlyReportDetailClient report={sectionReport} {...DEFAULTS} />);

      const items = within(screen.getByRole("list", { name: "Informes mensuales del periodo" })).getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("Abril");
      expect(items[0]).toHaveTextContent("No aplica");
      expect(items[1]).toHaveTextContent("Enviado");
      // May is sent, June is running: April is not part of the count.
      expect(screen.getByText("Va con 1 de 2 informes mensuales")).toBeInTheDocument();
    });

    it("shows the opening balance next to the closing balance", () => {
      wrap(<QuarterlyReportDetailClient report={sectionReport} {...DEFAULTS} />);

      expect(screen.getByText("Saldo al inicio")).toBeInTheDocument();
      expect(screen.getByText("Saldo al inicio").nextElementSibling).toHaveTextContent("300");
      expect(screen.getByText("Saldo acumulado al cierre").nextElementSibling).toHaveTextContent("700");
    });

    it("treats old reports as applicable every month and hides the opening balance", () => {
      wrap(<QuarterlyReportDetailClient report={quarterly} {...DEFAULTS} />);

      expect(screen.queryByText("Saldo al inicio")).not.toBeInTheDocument();
      expect(screen.queryByText("No aplica")).not.toBeInTheDocument();
      expect(screen.getByText("Va con 2 de 3 informes mensuales")).toBeInTheDocument();
    });
  });
});
