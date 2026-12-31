import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import messages from "../../../messages/es.json";
import type { YearEndClosure, YearEndClosureItem, YearEndOverview, YearEndYear } from "@/lib/api/year-end";
import { YearEndView, type YearEndLinks } from "./year-end-view";

const YEAR: YearEndYear = { year_id: 11, label: "2026", start_date: "2026-01-01", end_date: "2026-12-31", active: true };

const LINKS: YearEndLinks = { reports: true, folders: true, investitures: true, enrollments: true, catalog: true };

const open: YearEndOverview & { year: YearEndYear } = {
  state: "open",
  year: YEAR,
  closes_at: "2027-01-01T06:00:00.000Z",
  days_left: 17,
  next_year: { year_id: 12, label: "2027", start_date: "2027-01-01" },
  scope: { clubs: 12, local_fields: 3, unions: 1 },
  preview: {
    enrollments: 20,
    active: 18,
    pending_review: 2,
    folders: 20,
    folders_unevaluated: 4,
    close_month_reports: { with_data: 10, without_data: 3, not_opened: 5, generated: 2 },
    late_earlier: 0,
    annual_to_freeze: 20,
    quarter_to_freeze: { quarter: 4, count: 20 },
    finance_clubs: 12,
    investitures: 1,
    membership_requests: 0,
    class_validations: 0,
    insurance_proofs: 0,
    successions: 0,
    closed_undelivered: 0,
  },
  breakdown: [],
  blockers: [
    { key: "not_opened", count: 5, month: 12 },
    { key: "folders", count: 4, month: null },
  ],
  closure: null,
};

const closure: YearEndClosure = {
  started_at: "2027-01-01T06:00:05.000Z",
  finished_at: "2027-01-01T06:04:00.000Z",
  status: "completed",
  actor_kind: "system",
  next_year_activated_at: "2027-01-01T06:04:00.000Z",
  late_left: { count: 0, month: { year: 2026, month: 12 } },
  steps: [
    { key: "member_of_month", status: "done", attempts: 1, counts: { evaluated: 20, with_winners: 18 }, failures: [], finished_at: null },
    {
      key: "monthly_reports",
      status: "done",
      attempts: 2,
      counts: { created: 5, generated: 20, delivered: 20, closed_undelivered: 2 },
      failures: [{ ref: "Club Orión · Conquistadores", reason: "PDF timeout" }],
      finished_at: null,
    },
    { key: "periodic_reports", status: "done", attempts: 1, counts: { annual_frozen: 20, quarterly_frozen: 20 }, failures: [], finished_at: null },
    { key: "finance_period", status: "done", attempts: 1, counts: { closed: 12, already_closed: 0 }, failures: [], finished_at: null },
    { key: "commit", status: "done", attempts: 1, counts: { enrollments: 20, folders: 20, investitures: 1 }, failures: [], finished_at: null },
    { key: "notices", status: "done", attempts: 1, counts: { sent: 40 }, failures: [], finished_at: null },
  ],
};

const history: YearEndClosureItem[] = [
  {
    year_id: 10,
    label: "2025",
    closed_at: "2026-01-01T06:03:00.000Z",
    actor_kind: "system",
    totals: { enrollments: 18, folders: 18, reports_delivered: 210, undelivered: 0 },
    status: "completed",
  },
];

function renderView(props: Partial<React.ComponentProps<typeof YearEndView>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <YearEndView
        overview={open}
        closures={history}
        links={LINKS}
        computedAt="2026-12-14T18:30:00.000Z"
        pinnedYear={false}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("YearEndView", () => {
  afterEach(cleanup);

  it("says when the year closes by itself, with no close button", () => {
    renderView();

    expect(screen.getByRole("heading", { level: 1, name: "Cierre de año" })).toBeInTheDocument();
    expect(screen.getByText(/se cierra solo el 31 dic 2026 a las 23:59 · faltan 17 días/)).toBeInTheDocument();
    expect(screen.getByText(/El proceso empieza el 1 ene 2027 a las 00:00/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cerrar/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Todavía no existe el año/)).not.toBeInTheDocument();
  });

  it("lists the blockers with a link to where each one is resolved", () => {
    renderView();

    const section = screen.getByRole("heading", { name: "Conviene resolver antes" }).closest("section") as HTMLElement;
    expect(within(section).getByText("5 secciones no han abierto el informe de diciembre")).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: /Ver en Reportes/ })).toHaveAttribute(
      "href",
      "/dashboard/reports?period=2026-12&view=attention",
    );
    expect(within(section).getByRole("link", { name: /Ver carpetas/ })).toHaveAttribute(
      "href",
      "/dashboard/clubs/evidence-folders",
    );
  });

  it("hides a blocker link the user cannot open", () => {
    renderView({ links: { ...LINKS, folders: false } });

    expect(screen.queryByRole("link", { name: /Ver carpetas/ })).not.toBeInTheDocument();
  });

  it("warns when the next year does not exist yet", () => {
    renderView({ overview: { ...open, next_year: null } });

    expect(screen.getByText("Todavía no existe el año que empieza el 1 ene 2027")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Años eclesiásticos" })).toHaveAttribute(
      "href",
      "/dashboard/catalogs/ecclesiastical-years",
    );
  });

  it("shows the record step by step after the closing, with attempts and failures", () => {
    renderView({ overview: { ...open, state: "closed", days_left: 0, closure, blockers: [] } });

    expect(screen.getByText("2026 cerrado")).toBeInTheDocument();
    expect(screen.getByText(/Los pasos terminaron con 1 fallo pendiente y 1 reintento/)).toBeInTheDocument();
    expect(screen.getByText("20 informes mensuales entregados")).toBeInTheDocument();
    expect(screen.getByText("2 intentos")).toBeInTheDocument();
    expect(screen.getAllByText("Hecho").length).toBeGreaterThan(0);
    expect(screen.queryByText("Conviene resolver antes")).not.toBeInTheDocument();
    expect(screen.getByText(/El cierre no tiene reapertura/)).toBeInTheDocument();
  });

  it("says the year is closing while the run goes on", () => {
    renderView({
      overview: { ...open, state: "closing", days_left: 0, closure: { ...closure, status: "running", finished_at: null } },
    });

    expect(screen.getByText("2026 cerrándose")).toBeInTheDocument();
    expect(screen.getByText(/El cierre sigue en curso/)).toBeInTheDocument();
  });

  it("lists past closings and says when they could not load", async () => {
    const user = userEvent.setup();
    renderView();
    await user.click(screen.getByRole("button", { name: /Cierres anteriores/ }));
    expect(screen.getByText(/cerrado el 1 ene 2026 por el sistema/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver registro de 2025/ })).toHaveAttribute("href", "/dashboard/year-end?year=10");

    cleanup();
    renderView({ closures: null });
    await user.click(screen.getByRole("button", { name: /Cierres anteriores/ }));
    expect(screen.getByText("No pudimos cargar los cierres anteriores.")).toBeInTheDocument();

    cleanup();
    renderView({ closures: [] });
    await user.click(screen.getByRole("button", { name: /Cierres anteriores/ }));
    expect(screen.getByText("Todavía no hay cierres anteriores.")).toBeInTheDocument();
  });

  it("offers the way back when a past year is pinned", () => {
    renderView({ pinnedYear: true });

    expect(screen.getByRole("link", { name: /Volver al año en curso/ })).toHaveAttribute("href", "/dashboard/year-end");
  });
});
