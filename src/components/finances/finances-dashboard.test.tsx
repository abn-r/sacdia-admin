import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { FinanceSummary, PaginatedFinances } from "@/lib/api/finances";
import { FinancesDashboard } from "./finances-dashboard";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

const mockPush = vi.fn();
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  usePathname: () => "/dashboard/finances",
  useSearchParams: () => new URLSearchParams(),
}));
const caps = { create: true, update: true, delete: true };
vi.mock("@/lib/auth/screen-catalog/use-screen-access", () => ({
  useScreenAccess: () => ({
    canCapability: (_screen: string, cap: "create" | "update" | "delete") => caps[cap],
  }),
}));

const mockList = vi.fn();
const mockSummary = vi.fn();
const mockByCategory = vi.fn();
vi.mock("@/lib/api/finances", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/finances")>();
  return {
    ...actual,
    listFinances: (...args: unknown[]) => mockList(...args),
    getFinanceSummary: (...args: unknown[]) => mockSummary(...args),
    getFinanceByCategory: (...args: unknown[]) => mockByCategory(...args),
    getFinanceCategories: async () => [
      { finance_category_id: 1, name: "Cuotas", type: 0 },
      { finance_category_id: 3, name: "Material", type: 1 },
    ],
  };
});

const YEAR = new Date().getFullYear();

const SUMMARY: FinanceSummary = {
  club_id: 7,
  period: String(YEAR),
  total_income: 1000,
  total_expense: 400,
  net: 600,
  balance: 2600,
  movement_count: 5,
  year_income: 3000,
  year_expenses: 400,
  period_closed: null,
  ecclesiastical_year: { year_id: 1, name: "2026-2027", start_date: "2026-07-01", end_date: "2027-06-30" },
};

function page(rows: number[], total: number, pageNumber = 1): PaginatedFinances {
  return {
    total,
    page: pageNumber,
    limit: 20,
    data: rows.map((id) => ({
      finance_id: id,
      year: YEAR,
      month: 3,
      amount: 100,
      description: `Mov ${id}`,
      club_type_id: 1,
      finance_category_id: 1,
      finance_date: `${YEAR}-03-10T00:00:00.000Z`,
      club_section_id: id % 2 === 0 ? 11 : 10,
      active: true,
      period_closed: id === 2,
      finances_categories: { name: "Cuotas", type: 0 as const },
    })),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  caps.create = caps.update = caps.delete = true;
  mockSummary.mockResolvedValue(SUMMARY);
  mockByCategory.mockResolvedValue({
    club_id: 7,
    club_section_id: null,
    period: String(YEAR),
    income: [],
    expenses: [],
    totals: { income: 0, expenses: 0 },
  });
  mockList.mockImplementation(async (_club: number, filters: { postClosing?: string }) =>
    filters.postClosing ? { total: 0, page: 1, limit: 100, data: [] } : page([1, 2], 45),
  );
});
afterEach(cleanup);

const SECTIONS = [
  { club_section_id: 10, club_type_id: 1, name: "Conquistadores" },
  { club_section_id: 11, club_type_id: 2, name: "Aventureros" },
];

function renderDashboard(sectionId: number | "all" = "all") {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <FinancesDashboard clubId={7} clubName="Club" sections={SECTIONS} sectionId={sectionId} />
    </NextIntlClientProvider>,
  );
}

const MONTH = new Date().getMonth() + 1;

function mainCalls() {
  return mockList.mock.calls.filter(([, f]) => !f.postClosing);
}

describe("FinancesDashboard (libro del club)", () => {
  it("opens on the current month and loads the first page server-side", async () => {
    renderDashboard();

    await screen.findAllByText("Mov 1");
    expect(mainCalls()[0]).toEqual([
      7,
      { year: YEAR, month: MONTH, clubSectionId: undefined, page: 1, limit: 20, type: undefined, search: undefined },
    ]);
    expect(mockSummary).toHaveBeenCalledWith(7, YEAR, MONTH, undefined);
    expect(mockByCategory).toHaveBeenCalledWith(7, YEAR, MONTH, undefined);
  });

  it("shows the five figures with the opening balance derived from the summary", async () => {
    renderDashboard();
    const strip = await screen.findByRole("list", { name: "Cifras del periodo" });
    for (const label of ["Saldo inicial", "Ingresos", "Egresos", "Saldo acumulado"]) {
      expect(within(strip).getByText(label)).toBeInTheDocument();
    }
    expect(within(strip).getByText("$2,000")).toBeInTheDocument(); // 2600 - 600
    expect(within(strip).getByText("$2,600")).toBeInTheDocument();
    expect(await screen.findByTestId("church-year-line")).toHaveTextContent("2026-2027");
  });

  it("uses ONE combined period selector", async () => {
    renderDashboard();
    await screen.findAllByText("Mov 1");
    expect(screen.getByRole("combobox", { name: "Periodo" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /^(Año|Mes)$/ })).not.toBeInTheDocument();
  });

  it("closed month, user cannot write: visible reason and a disabled «Nuevo movimiento»", async () => {
    mockSummary.mockResolvedValue({ ...SUMMARY, period_closed: true, viewer: { can_write_closed_period: false } });
    renderDashboard();

    const state = await screen.findByTestId("period-state");
    expect(state).toHaveTextContent("Mes cerrado: solo lectura. Administración corrige y elimina.");
    expect(screen.getByRole("button", { name: /Nuevo movimiento/ })).toBeDisabled();
    await screen.findAllByText("Mov 2");
    expect(screen.queryByText("Mes cerrado", { selector: "span.sr-only" })).not.toBeInTheDocument();
  });

  it("closed month, admin: can still create (the form asks for the note)", async () => {
    mockSummary.mockResolvedValue({ ...SUMMARY, period_closed: true, viewer: { can_write_closed_period: true } });
    renderDashboard();
    await screen.findByTestId("period-state");
    expect(screen.getByRole("link", { name: /Nuevo movimiento/ })).toBeInTheDocument();
  });

  it("without the create capability there is no «Nuevo movimiento» at all", async () => {
    caps.create = false;
    renderDashboard();
    await screen.findAllByText("Mov 1");
    expect(screen.queryByRole("link", { name: /Nuevo movimiento/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nuevo movimiento/ })).not.toBeInTheDocument();
  });

  it("opens the movement sheet from the row and returns focus to the row on close", async () => {
    renderDashboard();
    const [rowButton] = await screen.findAllByRole("button", { name: /Abrir Mov 1/ });
    rowButton.focus();
    fireEvent.click(rowButton);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAccessibleName("Mov 1");

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toHaveAttribute("data-movement-row", "1"));
  });

  it("filters by type on the server and searches with a debounce", async () => {
    renderDashboard();
    await screen.findAllByText("Mov 1");

    fireEvent.click(screen.getByRole("radio", { name: "Ingresos" }));
    await waitFor(() => expect(mainCalls().at(-1)?.[1]).toMatchObject({ type: "income", page: 1 }));

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar movimientos" }), { target: { value: "cuotas" } });
    await waitFor(() => expect(mainCalls().at(-1)?.[1]).toMatchObject({ type: "income", search: "cuotas" }));
  });

  it("offers «Tras el cierre» with its count, including deleted movements, inert and not counted", async () => {
    mockList.mockImplementation(async (_club: number, filters: { postClosing?: string }) => {
      if (filters.postClosing === "changed") {
        return { total: 1, page: 1, limit: 100, data: [{ ...page([5], 1).data[0], post_closing_change_count: 1, period_closed: true }] };
      }
      if (filters.postClosing === "deleted") {
        return {
          total: 1,
          page: 1,
          limit: 100,
          data: [
            {
              ...page([6], 1).data[0],
              deleted: true,
              period_closed: true,
              deletion: { deleted_at: "2026-12-04T10:00:00.000Z", deleted_by_name: "Lucía Paredes", note: "Duplicado" },
            },
          ],
        };
      }
      return page([1, 2], 2);
    });
    renderDashboard();

    const option = await screen.findByRole("radio", { name: "Tras el cierre · 2" });
    fireEvent.click(option);

    await screen.findAllByText("Mov 5");
    expect(screen.queryByRole("button", { name: /Abrir Mov 6/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Eliminado").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Eliminado por Lucía Paredes/).length).toBeGreaterThan(0);
  });

  it("paginates on the server", async () => {
    mockList.mockImplementation(async (_c: number, f: { postClosing?: string; page?: number }) =>
      f.postClosing ? { total: 0, page: 1, limit: 100, data: [] } : page([1, 2], 45, f.page ?? 1),
    );
    renderDashboard();
    await screen.findAllByText("Mov 1");

    fireEvent.click(screen.getByRole("button", { name: /siguiente/i }));
    await waitFor(() => expect(mainCalls().at(-1)?.[1]).toMatchObject({ page: 2 }));
  });

  it("keeps the summary scoped when a section is selected", async () => {
    renderDashboard(10);
    await screen.findAllByText("Mov 1");
    expect(mockSummary).toHaveBeenCalledWith(7, YEAR, MONTH, 10);
    expect(mainCalls()[0][1]).toMatchObject({ clubSectionId: 10 });
  });

  it("shows an empty state when the period has no movements", async () => {
    mockList.mockResolvedValue({ total: 0, page: 1, limit: 20, data: [] });
    renderDashboard();
    expect(await screen.findByText("Sin movimientos")).toBeInTheDocument();
  });

  it("shows an error with retry when the list fails and nothing is cached", async () => {
    mockList.mockRejectedValue(new Error("boom"));
    renderDashboard();
    expect(await screen.findByText(messages.finances.dashboard.transactionsLoadError)).toBeInTheDocument();
  });

  it("heads the ledger with the club name as h1, the local field and the breadcrumb for territorial roles", async () => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <FinancesDashboard
          clubId={7}
          clubName="Club Orión"
          localFieldName="Campo Valle Alto"
          sections={SECTIONS}
          sectionId="all"
          showBreadcrumb
        />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1, name: /Club Orión/ })).toBeInTheDocument();
    expect(screen.getByText("Campo Valle Alto")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Finanzas" })).toHaveAttribute("href", "/dashboard/finances");
    await screen.findAllByText("Mov 1");
  });

  it("picks the section with a segmented control (all + one per section) that navigates with ?club=&section=", async () => {
    renderDashboard();
    await screen.findAllByText("Mov 1");

    const group = screen.getByRole("radiogroup", { name: "Sección" });
    expect(within(group).getByRole("radio", { name: "Todas las secciones" })).toBeChecked();
    fireEvent.click(within(group).getByRole("radio", { name: /Conquistadores/ }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/finances?club=7&section=10");
    fireEvent.click(within(group).getByRole("radio", { name: "Todas las secciones" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/finances?club=7");
  });

  it("filters by category on the server", async () => {
    renderDashboard();
    await screen.findAllByText("Mov 1");

    fireEvent.change(screen.getByRole("combobox", { name: "Categoría" }), { target: { value: "3" } });
    await waitFor(() => expect(mainCalls().at(-1)?.[1]).toMatchObject({ categoryId: 3, page: 1 }));
  });

  it("footer: count with «más reciente primero» and the sum of what is listed; no pager for one page", async () => {
    mockList.mockImplementation(async (_c: number, f: { postClosing?: string }) =>
      f.postClosing ? { total: 0, page: 1, limit: 100, data: [] } : page([1, 2], 2),
    );
    renderDashboard();
    await screen.findAllByText("Mov 1");

    expect(screen.getByText("2 movimientos · más reciente primero")).toBeInTheDocument();
    expect(screen.getByTestId("ledger-sum")).toHaveTextContent("Suma +$200");
    expect(screen.queryByRole("button", { name: /siguiente/i })).not.toBeInTheDocument();
  });

  it("the selected period label follows the backend state, not the calendar", async () => {
    // The current month is "open" by the calendar rule, but the backend says it is closed.
    mockSummary.mockResolvedValue({ ...SUMMARY, period_closed: true });
    renderDashboard();
    await screen.findAllByText("Mov 1");
    const select = screen.getByRole("combobox", { name: "Periodo" }) as HTMLSelectElement;
    await waitFor(() => expect(select.options[select.selectedIndex].text).toMatch(/· cerrado$/));
  });

  it("explains the category balance below «Por categoría»", async () => {
    renderDashboard();
    expect(await screen.findByText(/Saldo inicial = saldo acumulado − neto del periodo\./)).toBeInTheDocument();
  });
});
