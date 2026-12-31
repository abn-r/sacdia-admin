import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type {
  CoverageMark,
  InsuranceCounts,
  InsuranceCoverage,
  InsuranceCoverageClub,
  InsuranceCoverageField,
  InsurancePersonSearchResult,
} from "@/lib/api/insurance-coverage";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push, replace: vi.fn() }),
  usePathname: () => "/dashboard/insurance",
  useSearchParams: () => new URLSearchParams(),
}));

const mockSearch = vi.fn();
vi.mock("@/lib/api/insurance-coverage", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/insurance-coverage")>();
  return { ...original, searchInsurancePeople: (...a: unknown[]) => mockSearch(...a) };
});

import { CoverageView } from "@/components/insurance/coverage-view";
import { CoverageMarkLabel } from "@/components/insurance/coverage-mark";

const YEAR = { ecclesiastical_year_id: 7, label: "2026-2027", start_date: "2026-08-01", end_date: "2027-07-31" };

function counts(over: Partial<InsuranceCounts> = {}): InsuranceCounts {
  return { total: 10, covered: 10, uninsured: 0, in_order: 0, in_review: 0, proof_rejected: 0, free: 0, ...over };
}

function field(id: number, name: string, over: Partial<InsuranceCoverageField> = {}): InsuranceCoverageField {
  return {
    local_field_id: id,
    name,
    clubs_count: 2,
    counts: counts(),
    prices: [
      { club_type_id: 1, club_type_name: "Conquistadores", clubs_count: 2, insurance_cycle_config_id: 1, unit_cost: "350.00" },
    ],
    purchase_deadline: "2027-02-28",
    deadline_locked: false,
    has_payment_instructions: true,
    ...over,
  };
}

function club(id: number, name: string, fieldId: number, c: Partial<InsuranceCounts> = {}): InsuranceCoverageClub {
  return {
    club_id: id,
    name,
    church_name: `Iglesia ${name}`,
    local_field_id: fieldId,
    sections: [{ club_section_id: id * 10, club_type_id: 1, club_type_name: "Conquistadores", has_price: true }],
    counts: counts(c),
  };
}

function coverage(over: Partial<InsuranceCoverage> = {}): InsuranceCoverage {
  return {
    viewer: { scope: { level: "union", id: 1 }, can_configure: false, config_local_field_id: null, can_choose_config_field: false },
    year: YEAR,
    totals: counts({ total: 30, covered: 20, uninsured: 8, in_order: 2 }),
    local_fields: [
      field(1, "Campo Norte", { counts: counts({ total: 20, covered: 10, uninsured: 8, in_order: 2 }) }),
      field(2, "Campo Sur"),
    ],
    clubs: [
      club(10, "Orión", 1, { covered: 2, uninsured: 8 }),
      club(11, "Alfa", 1, { covered: 8, in_order: 2 }),
      club(12, "Delta", 2),
    ],
    ...over,
  };
}

function renderView(props: Partial<React.ComponentProps<typeof CoverageView>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <CoverageView coverage={coverage()} canReviewOrders={false} {...props} />
    </NextIntlClientProvider>,
  );
}

function clubNames(): string[] {
  const table = screen.getByRole("table", { name: "Cobertura por club" });
  return within(table)
    .getAllByRole("link")
    .map((link) => link.textContent ?? "");
}

beforeEach(() => {
  mockSearch.mockReset().mockResolvedValue([]);
  push.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T15:00:00Z"));
  window.history.replaceState(null, "", "/dashboard/insurance");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CoverageMarkLabel", () => {
  const mark = (over: Partial<CoverageMark>): CoverageMark => ({ kind: "no_price", tone: "warning", types: [], count: 0, ...over });
  const words = (m: CoverageMark, scope?: "club" | "field") => {
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <CoverageMarkLabel mark={m} {...(scope ? { scope } : {})} />
      </NextIntlClientProvider>,
    );
    const text = document.querySelector("[data-mark]")?.textContent;
    cleanup();
    return text;
  };

  it("says what each mark asks for", () => {
    expect(words(mark({}))).toBe("Sin precio");
    expect(words(mark({ types: ["Aventureros", "Guías Mayores"] }))).toBe("Sin precio para Aventureros y Guías Mayores");
    expect(words(mark({ kind: "no_instructions" }))).toBe("Sin instrucciones de pago");
    expect(words(mark({ kind: "proof_rejected", tone: "error", count: 3 }))).toBe("Comprobante rechazado");
    expect(words(mark({ kind: "proof_rejected", tone: "error", count: 3 }), "field")).toBe("3 comprobantes rechazados");
    expect(words(mark({ kind: "nobody_covered" }))).toBe("Nadie asegurado");
    expect(words(mark({ kind: "free_unused", tone: "info", count: 2 }))).toBe("Seguros libres sin usar");
  });
});

describe("CoverageView", () => {
  it("shows the finding, the year line and the four figures", () => {
    renderView();
    expect(screen.getByRole("heading", { level: 1, name: "Cobertura del seguro" })).toBeTruthy();
    expect(screen.getByText("3 clubes", { selector: "b" })).toBeTruthy();
    expect(screen.getByText(/2026-2027/)).toBeTruthy();
    const figures = screen.getByRole("list", { name: /Resumen del seguro/ });
    expect(within(figures).getByText("Con seguro")).toBeTruthy();
    expect(within(figures).getByText("Seguros libres")).toBeTruthy();
  });

  it("links to Órdenes de pago only for who reviews them", () => {
    renderView();
    expect(screen.queryByRole("link", { name: /Revisar pagos/ })).toBeNull();
    cleanup();
    renderView({ canReviewOrders: true });
    expect(screen.getByRole("link", { name: /Revisar pagos/ }).getAttribute("href")).toBe("/dashboard/payment-orders");
  });

  it("sorts most uninsured first and re-sorts by a header", () => {
    renderView();
    expect(clubNames()).toEqual(["Orión", "Alfa", "Delta"]);
    fireEvent.click(screen.getByRole("button", { name: "Ordenar por Club" }));
    expect(clubNames()).toEqual(["Alfa", "Delta", "Orión"]);
  });

  it("keeps only clubs with something pending", () => {
    renderView();
    fireEvent.click(screen.getByRole("switch", { name: "Solo con pendientes" }));
    expect(clubNames()).toEqual(["Orión", "Alfa"]);
  });

  it("filters clubs without accents and offers to clear the search", () => {
    renderView();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "orion" } });
    expect(clubNames()).toEqual(["Orión"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "x" } });
    expect(screen.getByText("Nada coincide con «x».")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Quitar búsqueda" }));
    expect(clubNames()).toHaveLength(3);
  });

  it("switches to the field table and narrows to a field", () => {
    renderView();
    fireEvent.click(screen.getByRole("radio", { name: "Por campo" }));
    const table = screen.getByRole("table", { name: "Cobertura por campo local" });
    fireEvent.click(within(table).getByRole("button", { name: /^Campo Norte/ }));
    expect(clubNames()).toEqual(["Orión", "Alfa"]);
    expect(screen.queryByRole("radio", { name: "Por campo" })).toBeNull();
    expect(window.location.search).toBe("?local_field_id=1");
  });

  it("hides the field controls with a single field", () => {
    renderView({ coverage: coverage({ local_fields: [field(1, "Campo Norte")], clubs: [club(10, "Orión", 1)] }) });
    expect(screen.queryByRole("combobox", { name: "Campo local" })).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("searches people from two characters after a pause, in the picked field", async () => {
    vi.useRealTimers();
    vi.useFakeTimers();
    const person: InsurancePersonSearchResult = {
      user_id: "u1",
      name: "Mateo Herrera",
      picture: null,
      role_label: "Miembro",
      is_staff: false,
      status: "uninsured",
      club: { club_id: 10, name: "Orión" },
      section: { club_section_id: 100, club_type_name: "Conquistadores" },
    };
    mockSearch.mockResolvedValue(Array.from({ length: 8 }, (_, i) => ({ ...person, user_id: `u${i}` })));
    renderView({ initialFieldId: 1 });

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "m" } });
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(mockSearch).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ma" } });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "mat" } });
    await act(async () => {
      vi.advanceTimersByTime(299);
    });
    expect(mockSearch).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(mockSearch).toHaveBeenCalledWith("mat", 1);

    const group = screen.getByRole("region", { name: /Personas que coinciden/ });
    const rows = within(group).getAllByRole("link");
    expect(rows).toHaveLength(6);
    expect(rows[0].getAttribute("href")).toBe("/dashboard/insurance/clubs/10?person=u0");
    fireEvent.click(within(group).getByRole("button", { name: "Ver las 8" }));
    expect(within(group).getAllByRole("link")).toHaveLength(8);
  });

  it("says when no year is active", () => {
    renderView({ coverage: coverage({ year: null }) });
    expect(screen.getByText("No hay año eclesiástico activo.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("says when there are no clubs, and when nothing is pending", () => {
    renderView({ coverage: coverage({ clubs: [] }) });
    expect(screen.getByText(/No hay clubes activos/)).toBeTruthy();
    cleanup();
    renderView({
      coverage: coverage({ totals: counts({ total: 10 }), local_fields: [field(1, "Campo Norte")], clubs: [club(12, "Delta", 1)] }),
    });
    fireEvent.click(screen.getByRole("switch", { name: "Solo con pendientes" }));
    expect(screen.getByText("Ningún club tiene pendientes.")).toBeTruthy();
  });

  it("warns about a missing price and links to Configuración for who configures", () => {
    const noPrice = field(2, "Campo Sur", {
      prices: [{ club_type_id: 2, club_type_name: "Aventureros", clubs_count: 1, insurance_cycle_config_id: null, unit_cost: null }],
    });
    renderView({
      coverage: coverage({
        viewer: { scope: { level: "all", id: null }, can_configure: true, config_local_field_id: null, can_choose_config_field: true },
        local_fields: [field(1, "Campo Norte"), noPrice],
      }),
    });
    expect(screen.getByText(/Sin precio 2026-2027: Campo Sur/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Fijar el precio/ }).getAttribute("href")).toBe(
      "/dashboard/insurance/config?local_field_id=2",
    );
  });
});
