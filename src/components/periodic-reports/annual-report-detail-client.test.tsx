import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { AdminAnnualReport } from "@/lib/api/reports";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const api = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  regenerateAnnual: vi.fn(),
  downloadAnnual: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: api.refresh }),
}));

vi.mock("sonner", () => ({ toast: { success: api.toastSuccess, error: api.toastError } }));

vi.mock("@/lib/api/reports", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/reports")>();
  return {
    ...actual,
    regenerateAnnualReport: api.regenerateAnnual,
    triggerAnnualReportPdfDownload: api.downloadAnnual,
  };
});

import { AnnualReportDetailClient } from "./annual-report-detail-client";

const annual: AdminAnnualReport = {
  annual_report_id: 31,
  club_id: 4,
  club_section_id: 7,
  ecclesiastical_year_id: 11,
  ecclesiastical_year: { year_id: 11, start_date: "2025-08-01", end_date: "2026-07-31" },
  status: "draft",
  auto_generated_at: "2026-07-02T15:00:00.000Z",
  club: { club_id: 4, name: "Club Águilas", churches: { name: "Iglesia Central" } },
  computed_data: {
    member_count: 18,
    months_reported: 12,
    finances: { income: 5000, expenses: 3000, balance: 2000, total_balance: 7500, transactions: 40 },
    top_achievers: [{ user_id: "u9", name: "Luis Pérez", honors_count: 4 }],
    monthly_data: {
      months_submitted: 1,
      months_covered: [{ year: 2026, month: 3 }],
      planning_meetings: 4,
      parent_meetings: null,
      camporees_attended: 2,
      total_baptized: 31,
      baptized_this_year: null,
      all_investitures_completed: null,
      annual_achievements_description: null,
      community_service_description: [{ year: 2026, month: 3, text: "Limpieza del parque" }],
    },
  },
};
const closed: AdminAnnualReport = {
  ...annual,
  status: "finalized",
  finalized_at: "2026-08-17T03:30:00.000Z",
  finalized_by: null,
};

function wrap(node: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      {node}
    </NextIntlClientProvider>,
  );
}

const DEFAULTS = { canRegenerate: true, canDownload: true, today: "2025-08-20" };

function row(label: string) {
  return screen.getByText(label).nextElementSibling;
}

async function openRecalculate() {
  await userEvent.click(screen.getByRole("button", { name: "Más acciones del informe" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Recalcular ahora…" }));
}

describe("AnnualReportDetailClient", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("renders the hero with the ecclesiastical year, status, period range and club line", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { level: 1, name: "Anual 2025-2026" })).toBeInTheDocument();
    expect(screen.getByText("En curso")).toBeInTheDocument();
    expect(screen.getByText("Agosto de 2025 a julio de 2026")).toBeInTheDocument();
    expect(screen.getByText("Club Águilas · Iglesia Central")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Descargar PDF" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recalcular" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Más acciones del informe" })).not.toBeInTheDocument();
    expect(screen.queryByText("Percentil en el ranking")).not.toBeInTheDocument();
    expect(screen.queryByText(/Basado en/)).not.toBeInTheDocument();
  });

  it("open report with nothing missing shows the count and a 12 month strip", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} />);

    expect(screen.getByText("Va con 1 de 12 informes mensuales")).toBeInTheDocument();
    const items = within(screen.getByRole("list", { name: "Informes mensuales del periodo" })).getAllByRole("listitem");
    expect(items).toHaveLength(12);
    expect(items[0]).toHaveTextContent("Mes en curso");
    expect(items[1]).toHaveTextContent("Por venir");
    expect(items[7]).toHaveTextContent("Enviado");
  });

  it("open report with past months not covered lists the missing ones", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} today="2026-03-15" />);

    expect(screen.getByText("Faltan 7 informes mensuales del periodo")).toBeInTheDocument();
    expect(screen.getByText(/Va con 1 de 8 meses transcurridos/)).toBeInTheDocument();
  });

  it("shows the KPI strip with the baptized-of-the-year label and no target", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} />);

    const kpis = within(screen.getByRole("list", { name: "Cifras del periodo" }));
    expect(kpis.getByText("Miembros").nextElementSibling).toHaveTextContent("18");
    expect(kpis.getByText("Bautizados del año").nextElementSibling).toHaveTextContent("—");
    expect(kpis.getByText("Bautizados del año").nextElementSibling).not.toHaveTextContent(/^\d+ de/);
    expect(kpis.queryByText("Bautizados · blanco")).not.toBeInTheDocument();
    expect(kpis.getByText("Resultado del periodo").nextElementSibling).toHaveTextContent(/^\+/);
  });

  it("shows finances and the annual meetings card", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { name: "Finanzas" })).toBeInTheDocument();
    expect(row("Ingresos")).toHaveTextContent("5,000");
    expect(row("Egresos")).toHaveTextContent(/^−/);
    expect(row("Saldo acumulado al cierre")).toHaveTextContent("7,500");
    expect(row("Movimientos registrados")).toHaveTextContent("40");

    expect(screen.getByRole("heading", { name: "Reuniones y participación" })).toBeInTheDocument();
    expect(row("Reuniones de planeación")).toHaveTextContent("4");
    expect(row("Reuniones con padres")).toHaveTextContent("—");
    expect(row("Camporees")).toHaveTextContent("2");
    expect(row("Bautizados en la historia del club")).toHaveTextContent("31");
    expect(screen.queryByText("Asistencias al consejo juvenil")).not.toBeInTheDocument();
    expect(screen.queryByText("Certificados entregados")).not.toBeInTheDocument();
  });

  it("shows the top achievers card with pluralised honors", () => {
    wrap(
      <AnnualReportDetailClient
        report={{
          ...annual,
          computed_data: {
            ...annual.computed_data,
            top_achievers: [
              { user_id: "u9", name: "Luis Pérez", honors_count: 4 },
              { user_id: "u8", name: "Marta Ruiz", honors_count: 1 },
            ],
          },
        }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByRole("heading", { name: "Más especialidades completadas" })).toBeInTheDocument();
    expect(screen.getByText("Luis Pérez")).toBeInTheDocument();
    expect(screen.getByText("4 especialidades")).toBeInTheDocument();
    expect(screen.getByText("1 especialidad")).toBeInTheDocument();
  });

  it("shows the empty top achievers text", () => {
    wrap(
      <AnnualReportDetailClient
        report={{ ...annual, computed_data: { ...annual.computed_data, top_achievers: [] } }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Sin miembros destacados en este año.")).toBeInTheDocument();
  });

  it("narrative lists only entries with text, with the month name as term", () => {
    wrap(<AnnualReportDetailClient report={annual} {...DEFAULTS} />);

    expect(screen.getByRole("heading", { name: "Lo que contó la sección" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Servicio a la comunidad" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Logros del año" })).not.toBeInTheDocument();
    expect(screen.getByText("Limpieza del parque")).toBeInTheDocument();
    expect(screen.getByText("Marzo", { selector: "dt" })).toBeInTheDocument();
  });

  it("does not crash on old rows without monthly_data", () => {
    wrap(
      <AnnualReportDetailClient
        report={{ ...annual, computed_data: { member_count: 2 } }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Va con 0 de 12 informes mensuales")).toBeInTheDocument();
    expect(screen.getByText("Ningún informe mensual del periodo trae texto.")).toBeInTheDocument();
    expect(row("Reuniones de planeación")).toHaveTextContent("—");
  });

  it("shows an empty state when there is no computed data", () => {
    wrap(
      <AnnualReportDetailClient
        report={{ ...annual, auto_generated_at: null, computed_data: null }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Este informe todavía no tiene datos calculados.")).toBeInTheDocument();
    expect(screen.getByText("Sin calcular")).toBeInTheDocument();
  });

  it("shows translated directiva role names and falls back for unknown roles", () => {
    wrap(
      <AnnualReportDetailClient
        report={{
          ...annual,
          computed_data: {
            ...annual.computed_data,
            directiva: [
              { role: "deputy-director", user_id: "u2", name: "Beto" },
              { role: "secretary", user_id: "u3", name: "Carla" },
              { role: "custom-role", user_id: "u5", name: "Eva" },
            ],
          },
        }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("Subdirector")).toBeInTheDocument();
    expect(screen.getByText("Secretario")).toBeInTheDocument();
    expect(screen.getByText("Custom Role")).toBeInTheDocument();
    expect(screen.queryByText("deputy-director")).not.toBeInTheDocument();
  });

  it("shows the empty directiva text", () => {
    wrap(
      <AnnualReportDetailClient
        report={{ ...annual, computed_data: { ...annual.computed_data, directiva: [] } }}
        {...DEFAULTS}
      />,
    );

    expect(screen.getByText("El club no tiene directiva registrada en este periodo.")).toBeInTheDocument();
  });

  it("shows Cerrado with its closing date and offers the actions menu only to global admins", () => {
    wrap(<AnnualReportDetailClient report={closed} {...DEFAULTS} today="2026-12-05" />);

    expect(screen.getAllByText("Cerrado").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Cerrado el .*2026/)).toBeInTheDocument();
    expect(screen.getByText(/Se calculó con 1 de 12 informes mensuales/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Más acciones del informe" })).toBeInTheDocument();

    cleanup();
    wrap(<AnnualReportDetailClient report={closed} canRegenerate={false} canDownload today="2026-12-05" />);
    expect(screen.queryByRole("button", { name: "Más acciones del informe" })).not.toBeInTheDocument();
  });

  it("asks for confirmation before recalculating a closed report", async () => {
    api.regenerateAnnual.mockResolvedValue({ ...closed });
    wrap(<AnnualReportDetailClient report={closed} {...DEFAULTS} today="2026-12-05" />);

    await openRecalculate();
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("¿Recalcular este informe cerrado?");
    expect(dialog).toHaveTextContent("Club Águilas · Anual 2025-2026");
    expect(api.regenerateAnnual).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Recalcular informe" }));
    await waitFor(() => expect(api.regenerateAnnual).toHaveBeenCalledWith(31));
    await waitFor(() => expect(api.toastSuccess).toHaveBeenCalledWith("Datos recalculados."));
  });

  it("does not recalculate when the confirmation is cancelled", async () => {
    wrap(<AnnualReportDetailClient report={closed} {...DEFAULTS} today="2026-12-05" />);

    await openRecalculate();
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.regenerateAnnual).not.toHaveBeenCalled();
  });
});
