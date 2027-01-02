import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { FinanceOverview } from "@/lib/api/finances";
import { FinancesOverview, calendarYearOf } from "./finances-overview";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/dashboard/finances/overview",
  useSearchParams: () => new URLSearchParams(),
}));

const mockOverview = vi.fn();
vi.mock("@/lib/api/finances", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/finances")>();
  return { ...actual, getFinanceOverview: (...args: unknown[]) => mockOverview(...args) };
});

const DATA: FinanceOverview = {
  period: "2026-12",
  data: [
    {
      club_id: 5,
      club_name: "Club Orión",
      local_field: { local_field_id: 2, name: "Campo Sierra Norte" },
      income: 1000,
      expenses: 400,
      net: 600,
      balance: 2600,
      movements: 9,
      months_without_movements: 2,
      missed_months: [2, 5],
      last_movement_at: "2026-11-10T15:00:00.000Z",
      sections: [
        { club_section_id: 31, club_type_id: 1, club_type_name: "Aventureros", active: true },
        { club_section_id: 33, club_type_id: 3, club_type_name: "Guías Mayores", active: true },
      ],
      period_closed: false,
      period_closed_at: null,
      closed_months: [1, 2, 3],
    },
    {
      club_id: 6,
      club_name: "Club Álamo",
      local_field: null,
      income: 0,
      expenses: 90,
      net: -90,
      balance: -40,
      movements: 0,
      // Like the real backend: the open month is never in `missed_months`.
      months_without_movements: 0,
      missed_months: [],
      last_movement_at: null,
      sections: [{ club_section_id: 41, club_type_id: 2, club_type_name: "Conquistadores", active: true }],
      period_closed: false,
      period_closed_at: null,
      closed_months: [],
    },
  ],
  totals: { income: 1000, expenses: 490, net: 510, balance: 2560, movements: 9 },
  meta: { page: 1, limit: 100, total: 250, totalPages: 3 },
};

const YEARS = [
  { ecclesiastical_year_id: 3, name: "2024", start_date: "2024-01-01" },
  { ecclesiastical_year_id: 1, name: "2026", start_date: "2026-01-01" },
  { ecclesiastical_year_id: 2, name: "2025", start_date: "2025-01-01" },
  { ecclesiastical_year_id: 4, name: "2023", start_date: "2023-01-01" },
  { ecclesiastical_year_id: 5, name: "2022", start_date: "2022-01-01" },
  { ecclesiastical_year_id: 6, name: "2021", start_date: "2021-01-01" },
  { ecclesiastical_year_id: 7, name: "2020", start_date: "2020-01-01" },
  { ecclesiastical_year_id: 8, name: "2027", start_date: "2027-01-01" },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockOverview.mockResolvedValue(DATA);
});
afterEach(cleanup);

function renderOverview(
  props: Partial<React.ComponentProps<typeof FinancesOverview>> = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <FinancesOverview
          localFields={[
            { local_field_id: 2, name: "Campo Sierra Norte" },
            { local_field_id: 3, name: "Campo Sierra Sur" },
          ] as never}
          showLocalFieldFilter
          years={YEARS}
          activeYearId={1}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("calendarYearOf", () => {
  it("reads the year from the name, then from the start date", () => {
    expect(calendarYearOf({ ecclesiastical_year_id: 1, name: "Año 2026" })).toBe(2026);
    expect(calendarYearOf({ ecclesiastical_year_id: 1, name: "Actual", start_date: "2025-07-01" })).toBe(2025);
  });
});

describe("FinancesOverview", () => {
  it("requests the active year with limit 100 and renders totals and rows in consolidated mode", async () => {
    renderOverview();

    await screen.findByText("Club Orión");
    expect(mockOverview).toHaveBeenCalledWith({
      localFieldId: undefined,
      year: 2026,
      month: undefined,
      page: 1,
      limit: 100,
    });

    const totals = screen.getByRole("list", { name: "Totales del consolidado" });
    expect(within(totals).getByText("+$1,000")).toBeInTheDocument();
    expect(within(totals).getByText("$2,560")).toBeInTheDocument();
    expect(within(totals).getByText("9")).toBeInTheDocument();
    expect(screen.getByText("1 club al día, 1 con meses sin registrar", { exact: false })).toBeInTheDocument();
  });

  it("shows the club-list columns in the prototype order, Secciones included and not sortable", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    await screen.findByText("Club Orión");
    const names = screen.getAllByRole("columnheader").map((h) => h.textContent?.trim());
    expect(names).toEqual([
      "Club",
      "Secciones",
      "Campo local",
      "Ingresos",
      "Egresos",
      "Neto",
      "Saldo",
      "Movimientos",
      "Meses sin movimientos",
      "Último movimiento",
    ]);
    const sections = screen.getByRole("columnheader", { name: "Secciones" });
    expect(within(sections).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /ordenar por saldo/i })).toBeInTheDocument();
  });

  it("lists clubs without KPIs and remembers the club on open", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    await screen.findByText("Club Orión");
    expect(screen.getByRole("heading", { level: 1, name: "Finanzas" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Totales del consolidado" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("finances-overview-row-5"));
    expect(push).toHaveBeenCalledWith("/dashboard/finances?club=5");
    expect(decodeURIComponent(document.cookie)).toContain('"club":"5"');
    expect(screen.getByRole("link", { name: "Ver finanzas de Club Orión" })).toHaveAttribute(
      "href",
      "/dashboard/finances?club=5",
    );
  });

  it("keeps section logos in fixed slots so rows line up, with names for screen readers", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    const orion = await screen.findByTestId("finances-overview-row-5");
    const alamo = screen.getByTestId("finances-overview-row-6");

    expect(within(orion).getByText("Secciones: Aventureros, Guías Mayores")).toHaveClass("sr-only");
    expect(
      orion.querySelector('[data-section-slot="pathfinders"]')?.getAttribute("data-empty"),
    ).toBe("true");
    expect(
      alamo.querySelector('[data-section-slot="adventurers"]')?.getAttribute("data-empty"),
    ).toBe("true");
    expect(alamo.querySelector('[data-section-slot="pathfinders"] img')).not.toBeNull();
  });

  it("states the finding of the month with the unreported and negative clubs", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    try {
      renderOverview({ mode: "clubs", showLocalFieldFilter: false, defaultMonth: 12 });

      await screen.findByText("Club Orión");
      expect(mockOverview).toHaveBeenCalledWith(expect.objectContaining({ year: 2026, month: 12 }));
      expect(screen.getAllByText("250 clubes").length).toBeGreaterThan(0);
      expect(screen.getByText("1 sin capturar en diciembre")).toBeInTheDocument();
      expect(screen.getByText("Club Álamo con saldo negativo")).toBeInTheDocument();
      expect(
        within(screen.getByTestId("finances-overview-row-6")).getAllByText("Nada en diciembre").length,
      ).toBeGreaterThan(0);
      expect(screen.getByText("Abierto")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("signs the net and the negative balance and keeps the footer totals", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    const alamo = await screen.findByTestId("finances-overview-row-6");
    expect(within(alamo).getAllByText("−$90").length).toBeGreaterThan(0);
    expect(within(alamo).getAllByText("−$40").length).toBeGreaterThan(0);
    const orion = screen.getByTestId("finances-overview-row-5");
    expect(within(orion).getAllByText("+$600").length).toBeGreaterThan(0);
    expect(
      screen.getByText("Ingresos $1,000 · Egresos $490 · Neto +$510 · Saldo $2,560"),
    ).toBeInTheDocument();
  });

  it("says that search and sort only cover the loaded page when there are more pages", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    expect(await screen.findByText("Buscas y ordenas solo entre los clubes de esta página.")).toBeInTheDocument();
  });

  it("searches by name ignoring accents and offers to clear a search with no matches", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });
    await screen.findByText("Club Orión");

    fireEvent.change(screen.getByLabelText("Buscar club"), { target: { value: "alamo" } });
    expect(screen.queryByTestId("finances-overview-row-5")).not.toBeInTheDocument();
    expect(screen.getByTestId("finances-overview-row-6")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar club"), { target: { value: "zzz" } });
    expect(screen.getByText("Ningún club coincide con la búsqueda")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(screen.getByTestId("finances-overview-row-5")).toBeInTheDocument();
  });

  it("sorts the page by a figure column", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });
    await screen.findByText("Club Orión");

    fireEvent.click(screen.getByRole("button", { name: /ordenar por saldo/i }));
    const ids = screen.getAllByTestId(/finances-overview-row-/).map((r) => r.dataset.testid);
    expect(ids).toEqual(["finances-overview-row-5", "finances-overview-row-6"]);
    expect(screen.getByRole("columnheader", { name: /saldo/i })).toHaveAttribute("aria-sort", "descending");
  });

  it("stacks each row as a card below md with name, logos and balance first", async () => {
    renderOverview({ mode: "clubs", showLocalFieldFilter: false });

    const row = await screen.findByTestId("finances-overview-row-5");
    expect(row.className).toContain("max-md:flex");
    expect(row.closest("table")?.className).toContain("max-md:block");
    expect(within(row).getAllByText(/Neto \+\$600/).length).toBeGreaterThan(0);
  });

  it("hides the local field column at narrow widths like the club-enrollments queue", async () => {
    renderOverview();

    await screen.findByText("Club Orión");
    const header = screen.getByRole("columnheader", { name: "Campo local" });
    expect(header.className).toContain("md:max-xl:hidden");
  });

  it("offers ONE combined period selector instead of Año + Mes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    try {
      renderOverview();
      await screen.findByText("Club Orión");

      const select = screen.getByLabelText("Periodo") as HTMLSelectElement;
      expect(select.value).toBe("2026");
      expect(select.options[0].text).toBe("2026 · año completo");
      expect(screen.queryByLabelText("Año")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Mes")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows how many months are closed in the year view and the auto-close note", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    try {
      renderOverview();
      await screen.findByText("Club Orión");

      expect(screen.getByText(/3 meses cerrados · .* abierto/)).toBeInTheDocument();
      expect(screen.getByText(/El día 25 se avisa/)).toBeInTheDocument();
      expect(screen.getByText(/a medianoche \(hora del centro de México\)/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends local field, year and month filters and resets to page 1", async () => {
    renderOverview();
    await screen.findByText("Club Orión");

    fireEvent.click(screen.getByRole("button", { name: /siguiente/i }));
    await waitFor(() => expect(mockOverview).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));

    fireEvent.change(screen.getByLabelText("Campo local"), { target: { value: "3" } });
    await waitFor(() =>
      expect(mockOverview).toHaveBeenLastCalledWith({
        localFieldId: 3,
        year: 2026,
        month: undefined,
        page: 1,
        limit: 100,
      }),
    );

    fireEvent.change(screen.getByLabelText("Periodo"), { target: { value: "2026-04" } });
    await waitFor(() => expect(mockOverview).toHaveBeenLastCalledWith(expect.objectContaining({ month: 4, localFieldId: 3 })));

    fireEvent.change(screen.getByLabelText("Periodo"), { target: { value: "2025" } });
    await waitFor(() => expect(mockOverview).toHaveBeenLastCalledWith(expect.objectContaining({ year: 2025 })));
  });

  it("does not offer the local field filter to a single-field actor", async () => {
    renderOverview({ showLocalFieldFilter: false });

    await screen.findByText("Club Orión");
    expect(screen.queryByLabelText("Campo local")).not.toBeInTheDocument();
  });

  it("paginates with the server meta", async () => {
    renderOverview();
    await screen.findByText("Club Orión");

    fireEvent.click(screen.getByRole("button", { name: /siguiente/i }));

    await waitFor(() =>
      expect(mockOverview).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, limit: 100 }),
      ),
    );
  });

  it("shows an error with retry instead of an empty table", async () => {
    mockOverview.mockRejectedValueOnce(new Error("boom"));
    renderOverview();

    expect(await screen.findByText("No se pudo cargar el consolidado de finanzas.")).toBeInTheDocument();
    expect(screen.queryByText("Sin clubes para mostrar")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /reintentar/i }));
    await screen.findByText("Club Orión");
  });

  it("keeps the rows and warns that they are stale when a refresh fails", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider locale="es" messages={messages}>
          <FinancesOverview
            localFields={[]}
            showLocalFieldFilter={false}
            years={YEARS}
            activeYearId={1}
            mode="clubs"
          />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );
    await screen.findByText("Club Orión");

    mockOverview.mockRejectedValueOnce(new Error("boom"));
    await queryClient.refetchQueries();

    expect(await screen.findByText(/Mostramos los datos/)).toBeInTheDocument();
    expect(screen.getByTestId("finances-overview-row-5")).toBeInTheDocument();
  });

  it("shows the empty state when there are no clubs", async () => {
    mockOverview.mockResolvedValue({ ...DATA, data: [], meta: { ...DATA.meta, total: 0, totalPages: 1 } });
    renderOverview();

    expect(await screen.findByText("Sin clubes para mostrar")).toBeInTheDocument();
  });

  it("club table: no switcher, no visible labels over the controls, current month by default, footer inside the table", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    try {
      renderOverview({ mode: "clubs", defaultMonth: 12 });
      await screen.findByText("Club Orión");

      expect(screen.queryByText("Por club")).not.toBeInTheDocument();
      expect(screen.queryByText("Consolidado")).not.toBeInTheDocument();
      expect(screen.queryByRole("kpi-strip")).not.toBeInTheDocument();
      // Controls carry aria-label, not a visible <label> above them.
      expect(screen.getByLabelText("Campo local")).toBeInTheDocument();
      expect(document.querySelectorAll("label").length).toBe(0);
      const select = screen.getByLabelText("Periodo") as HTMLSelectElement;
      expect(select.value).toBe("2026-12");
      expect(screen.getByText(/clubes en Todos los clubes/)).toBeInTheDocument();
      expect(screen.getByText(/El día 25 se avisa/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
