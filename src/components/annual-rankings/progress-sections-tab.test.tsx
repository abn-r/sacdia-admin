import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { SectionRankingItem } from "@/lib/api/section-rankings";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/annual-folders/rankings",
  useSearchParams: () => new URLSearchParams("tab=sections"),
}));

import { ProgressSectionsTab, type SectionsTabView } from "./progress-sections-tab";

afterEach(cleanup);

const item = (id: number, club: string, pct: number | null, composition: SectionRankingItem["composition"]): SectionRankingItem => ({
  club_section_id: id,
  section_name: "Conquistadores",
  composite_score_pct: pct,
  active_enrollment_count: 24,
  composite_calculated_at: "2026-12-09T03:00:00Z",
  club_id: id,
  club_name: club,
  club_type_id: 2,
  local_field_id: 3,
  local_field_name: "Campo Valle Alto",
  composition,
});

const list = (items: SectionRankingItem[]): SectionsTabView => ({
  kind: "list",
  items,
  summary: { avg_pct: 58, at_least_70: 1, from_50_to_69: 0, below_50: 1, without_score: 0 },
  total: items.length,
  page: 1,
  totalPages: 1,
  limit: 20,
  multiField: false,
});

function renderTab(view: SectionsTabView) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ProgressSectionsTab
        clubTypeName="Conquistadores"
        clubTypeNames={{ 2: "Conquistadores" }}
        yearName="2026"
        territoryName="Campo Valle Alto"
        clubHrefBase={{ yearId: 2026 }}
        tabs={<nav aria-label="tabs" />}
        view={view}
      />
    </NextIntlClientProvider>,
  );
}

describe("ProgressSectionsTab", () => {
  it("shows the section average and no member scores", () => {
    renderTab(
      list([
        item(1, "Club Pléyades", 42, { class_pct: 40, investiture_pct: 50, camporee_pct: 36 }),
        item(2, "Club Orión", 74, null),
      ]),
    );

    expect(screen.getByRole("heading", { level: 2, name: "Formación de Conquistadores en Campo Valle Alto" })).toBeInTheDocument();
    expect(screen.getByText("58 %")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /1 con 70 % o más/ })).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Miembros activos" })).toBeInTheDocument();
    expect(screen.queryByText(/puntaje/i)).toBeNull();
    expect(screen.queryByText(/miembro del/i)).toBeNull();
  });

  it("opens a sheet with the composition of a section and a link to its club", () => {
    renderTab(list([item(1, "Club Pléyades", 42, { class_pct: 40, investiture_pct: 50, camporee_pct: 36 })]));

    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Ver composición de Club Pléyades" }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Por componente")).toBeInTheDocument();
    expect(within(sheet).getByText("Clases")).toBeInTheDocument();
    expect(within(sheet).getByText("36 %")).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: "Ver el club" })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings/1?year_id=2026",
    );
  });

  it("says when a section has no composition data", () => {
    renderTab(list([item(2, "Club Orión", 74, null)]));
    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Ver composición de Club Orión" }));
    expect(within(screen.getByRole("dialog")).getByText("Sin datos de composición.")).toBeInTheDocument();
  });

  it("asks to go down to a union above it", () => {
    renderTab({
      kind: "pick",
      unions: [{ id: 9, name: "Unión Andina", href: "/dashboard/annual-folders/rankings?tab=sections&union_id=9" }],
    });
    expect(screen.getByRole("heading", { name: "Baja a una unión" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Unión Andina/ })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings?tab=sections&union_id=9",
    );
  });
  it("draws sections without data in the bar and its label", () => {
    const view = list([item(1, "Club Pléyades", 42, null), item(2, "Club Orión", 74, null)]);
    if (view.kind !== "list") throw new Error("list view expected");
    renderTab({ ...view, summary: { ...view.summary, without_score: 3 } });
    const bar = screen.getByRole("img", { name: /3 sin dato/ });
    expect(bar.querySelector('[data-tone="none"]')).not.toBeNull();
    expect(screen.getByText("Sin dato")).toBeInTheDocument();
  });

  it("tells a calculated section without members from one never calculated", () => {
    renderTab(
      list([
        { ...item(1, "Club Pléyades", null, null), active_enrollment_count: 0 },
        { ...item(2, "Club Orión", null, null), active_enrollment_count: 0, composite_calculated_at: null },
        item(3, "Club Vega", 74, null),
      ]),
    );
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    const noMembers = rows.find((row) => within(row).queryByText("Club Pléyades"));
    const never = rows.find((row) => within(row).queryByText("Club Orión"));
    expect(within(noMembers!).getByText("Sin miembros activos")).toBeInTheDocument();
    expect(within(noMembers!).queryByText("Sin calcular")).toBeNull();
    expect(within(never!).getByText("Sin calcular")).toBeInTheDocument();
    expect(within(never!).getByText("—")).toBeInTheDocument();

    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Ver composición de Club Pléyades" }));
    expect(within(screen.getByRole("dialog")).getByText("Sin miembros activos")).toBeInTheDocument();
  });
});
