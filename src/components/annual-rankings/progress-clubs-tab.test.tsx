import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { TerritoryProgressRow } from "@/lib/api/annual-progress-summary";
import type { AnnualRankingLeaderboardRow } from "@/lib/api/annual-rankings";

import { ProgressClubsTab, type ClubsTabView } from "./progress-clubs-tab";

afterEach(cleanup);

const TIERS = [
  { slug: "diamante", name: "Diamante" },
  { slug: "oro", name: "Oro" },
  { slug: "plata", name: "Plata" },
  { slug: "bronce", name: "Bronce" },
];

const fieldRow = (over: Partial<TerritoryProgressRow>): TerritoryProgressRow => ({
  id: 1,
  name: "Campo Valle Alto",
  level: "local_field",
  clubs_count: 10,
  configured: true,
  fields_count: 1,
  configured_fields_count: 1,
  sections_count: 10,
  evaluated_count: 9,
  without_evaluated_folder_count: 1,
  by_tier: { diamante: 1, oro: 2, plata: 3, bronce: 1, none: 2 },
  gold_or_better_count: 3,
  progress_calculated_at: "2026-12-09T03:00:00Z",
  ...over,
});

const club = (id: number, name: string, points: number, tier: string | null): AnnualRankingLeaderboardRow => ({
  rank_position: id,
  club_enrollment_id: `e${id}`,
  club_section_id: 100 + id,
  club_id: id,
  club_name: name,
  club_type_id: 2,
  ecclesiastical_year_id: 2026,
  local_field_id: 3,
  current_points: points,
  max_points: 1000,
  progress_percentage: points / 10,
  current_tier: tier ? { name: tier, slug: tier.toLowerCase(), from_points: 850, to_points: 949, points_to_reach: null } : null,
  next_tier: { name: "Diamante", slug: "diamante", from_points: 950, to_points: 1000, points_to_reach: 950 - points },
  axes: [],
  components: [],
});

function renderTab(view: ClubsTabView) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ProgressClubsTab
        clubTypeName="Conquistadores"
        yearName="2026"
        territoryName="Unión Andina"
        tiers={TIERS}
        tabs={<nav aria-label="tabs" />}
        view={view}
      />
    </NextIntlClientProvider>,
  );
}

describe("ProgressClubsTab at an aggregate level", () => {
  it("summarizes recognitions and lists each child with its own link", () => {
    renderTab({
      kind: "aggregate",
      childLevel: "local_field",
      counts: {
        fields_count: 2,
        configured_fields_count: 1,
        sections_count: 18,
        evaluated_count: 16,
        without_evaluated_folder_count: 2,
        by_tier: { diamante: 2, oro: 3, plata: 4, bronce: 1, none: 6 },
      },
      children: [
        fieldRow({ id: 3, name: "Campo Valle Alto" }),
        fieldRow({ id: 4, name: "Campo Costa Norte", configured: false, configured_fields_count: 0, by_tier: null }),
      ],
      childHrefs: { 3: "/dashboard/annual-folders/rankings?local_field_id=3", 4: "/dashboard/annual-folders/rankings?local_field_id=4" },
      close: [],
    });

    expect(screen.getByRole("heading", { level: 2, name: "Conquistadores en Unión Andina" })).toBeInTheDocument();
    expect(screen.getByText("10 de 18")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /10 de 18 clubes con reconocimiento/ })).toBeInTheDocument();

    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: "Campo" })).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: /Campo Valle Alto/ })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings?local_field_id=3",
    );
    expect(within(table).getAllByText("Sin presupuesto").length).toBeGreaterThan(0);
    // Tinted status, not the neutral outline pill.
    expect(within(table).getAllByText("Sin presupuesto")[0]!.className).toMatch(/bg-warning/);
    expect(within(table).getAllByText("Tiene")[0]!.className).toMatch(/bg-success/);
  });

  it("lists the closest sections as «a {tier}» and points without a minus sign", () => {
    renderTab({
      kind: "aggregate",
      childLevel: "local_field",
      counts: {
        fields_count: 1,
        configured_fields_count: 1,
        sections_count: 10,
        evaluated_count: 9,
        without_evaluated_folder_count: 1,
        by_tier: { oro: 2, none: 7 },
      },
      children: [fieldRow({})],
      childHrefs: { 1: "/x" },
      close: [
        { clubId: 1, clubName: "Club Orión", sectionId: 11, fieldName: "Campo Valle Alto", nextTierSlug: "oro", nextTierName: "Oro", pointsToReach: 1 },
      ],
    });

    expect(screen.getByText("a Oro")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("1 pts")).toHaveClass("font-semibold");
    expect(screen.queryByText(/−/)).toBeNull();
  });

  it("says the level has nothing evaluated yet instead of an empty bar", () => {
    renderTab({
      kind: "aggregate",
      childLevel: "local_field",
      counts: {
        fields_count: 1,
        configured_fields_count: 1,
        sections_count: 8,
        evaluated_count: 0,
        without_evaluated_folder_count: 8,
        by_tier: null,
      },
      children: [fieldRow({ evaluated_count: 0, by_tier: null })],
      childHrefs: { 1: "/x" },
      close: null,
    });

    expect(screen.getByText("ningún club evaluado todavía")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});

describe("ProgressClubsTab at a field", () => {
  it("lists evaluated clubs and groups the ones without an evaluated folder", () => {
    renderTab({
      kind: "field",
      rows: [club(1, "Club Orión", 880, "Oro"), club(2, "Club Pléyades", 420, null)],
      withoutFolder: [
        { club_id: 3, club_name: "Club Vega", club_section_id: 103, club_enrollment_id: null, folder_status: null },
      ],
      budget: { maxPoints: 1000, scopeName: "Unión Andina" },
      clubHrefs: { 101: "/dashboard/annual-folders/rankings/101?year_id=2026", 102: "/dashboard/annual-folders/rankings/102?year_id=2026" },
      configHref: null,
      canManageBudgets: false,
    });

    expect(screen.getByRole("link", { name: "Club Orión" })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings/101?year_id=2026",
    );
    expect(screen.getAllByText("Sin carpeta evaluada").length).toBeGreaterThan(0);
    // Below md the reason stacks under the club name, in the same cell.
    expect(within(screen.getByText("Club Vega").closest("td")!).getByText("Sin carpeta evaluada en 2026")).toBeInTheDocument();
    expect(screen.getByText("Faltan 70 pts para Diamante")).toBeInTheDocument();
    // No places: «Progreso anual» never shows a position.
    expect(screen.queryByText(/^#\d/)).toBeNull();
  });

  it("explains a field without budget and where to fix it", () => {
    renderTab({
      kind: "field",
      rows: [],
      withoutFolder: [],
      budget: null,
      clubHrefs: {},
      configHref: "/dashboard/annual-folders/rankings?tab=config&local_field_id=3",
      canManageBudgets: true,
    });

    expect(screen.getByText("Unión Andina no tiene presupuesto para Conquistadores en 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Configuración" })).toHaveAttribute(
      "href",
      "/dashboard/annual-folders/rankings?tab=config&local_field_id=3",
    );
  });
});
