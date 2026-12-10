import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isTerritory = vi.fn();
const CLUBS = [
  { club_id: 1, name: "Club Águilas", sections: [] },
  { club_id: 2, name: "Club Orión", sections: [{ club_section_id: 20, club_type_id: 1, name: "Conquistadores" }] },
];

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: JSON.stringify({ club: "1" }) }) }),
}));
const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT:${to}`);
});
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/lib/auth/territory-scope", () => ({
  canAdminFilterByLocalField: () => true,
  listLocalFieldsForTerritory: async () => [],
  resolveAdminTerritoryScope: () => ({}),
}));
vi.mock("@/lib/api/catalogs", () => ({
  listClubTypes: async () => [],
  listEcclesiasticalYears: async () => [],
  getActiveEcclesiasticalYearId: async () => null,
}));
vi.mock("@/lib/club-context/load-clubs", () => ({
  loadClubContextClubs: async () => ({ ok: true, clubs: CLUBS }),
}));
vi.mock("@/lib/finances/overview-access", () => ({ canViewFinancesOverview: () => isTerritory() }));
vi.mock("@/components/finances/finances-dashboard", () => ({ FinancesDashboard: () => null }));
vi.mock("@/components/finances/finances-overview", () => ({ FinancesOverview: () => null }));
vi.mock("@/components/shared/club-context-bar", () => ({ ClubContextBar: () => null }));

import FinancesPage from "./page";
import FinancesOverviewPage from "./overview/page";
import { FinancesDashboard } from "@/components/finances/finances-dashboard";
import { FinancesOverview } from "@/components/finances/finances-overview";

function types(node: React.ReactNode, found: unknown[] = []): unknown[] {
  if (!React.isValidElement(node)) return found;
  found.push(node.type);
  const props = node.props as { children?: React.ReactNode };
  React.Children.forEach(props.children, (child) => types(child, found));
  return found;
}

beforeEach(() => vi.clearAllMocks());

describe("Finanzas entry", () => {
  it("territorial role without ?club= sees the club table even with a remembered club cookie", async () => {
    isTerritory.mockReturnValue(true);
    const tree = await FinancesPage({ searchParams: Promise.resolve({}) });
    const found = types(tree);
    expect(found).toContain(FinancesOverview);
    expect(found).not.toContain(FinancesDashboard);
  });

  it("territorial role with ?club= opens that club's ledger with the breadcrumb", async () => {
    isTerritory.mockReturnValue(true);
    const tree = await FinancesPage({ searchParams: Promise.resolve({ club: "2" }) });
    expect(types(tree)).toContain(FinancesDashboard);
    const dashboard = (tree as React.ReactElement<{ children: React.ReactNode }>).props.children;
    const element = React.Children.toArray(dashboard).find(
      (child) => React.isValidElement(child) && child.type === FinancesDashboard,
    ) as React.ReactElement<{ clubId: number; showBreadcrumb: boolean }>;
    expect(element.props.clubId).toBe(2);
    expect(element.props.showBreadcrumb).toBe(true);
  });

  it("a club role with a single club goes straight to its ledger", async () => {
    isTerritory.mockReturnValue(false);
    const tree = await FinancesPage({ searchParams: Promise.resolve({ club: "2" }) });
    expect(types(tree)).toContain(FinancesDashboard);
  });

  it("/overview redirects to /dashboard/finances", async () => {
    await expect(FinancesOverviewPage()).rejects.toThrow("REDIRECT:/dashboard/finances");
    expect(redirect).toHaveBeenCalledWith("/dashboard/finances");
  });
});
