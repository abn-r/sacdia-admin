import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockSummary = vi.fn();
const mockPush = vi.fn();
const mockReplace = vi.fn();

function translator(ns?: string) {
  const t = (key: string, values?: Record<string, unknown>) =>
    `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
  t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
  t.has = () => true;
  return t;
}

vi.mock("next-intl", () => ({
  useTranslations: translator,
  useFormatter: () => ({ dateTime: () => "9 dic 2026", number: (n: number) => String(n) }),
}));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns?: string) => translator(ns) }));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`REDIRECT:${href}`);
  },
  useRouter: () => ({ push: mockPush, replace: mockReplace, refresh: vi.fn() }),
  usePathname: () => "/dashboard/inventory",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u-1" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({ title, description }: { title: string; description?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      <div data-testid="finding">{description}</div>
    </header>
  ),
}));
vi.mock("@/components/shared/territory-unconfigured", () => ({
  TerritoryUnconfigured: () => <p>territory-unconfigured</p>,
}));
vi.mock("@/lib/api/inventory", () => ({ getInventorySummary: (...a: unknown[]) => mockSummary(...a) }));

import { ApiError } from "@/lib/api/client";
import { summary, summaryClub } from "@/lib/inventory/__fixtures__/inventory";
import InventoryPage from "./page";

const T = "inventory.landing";

async function renderPage(params: Record<string, string> = {}) {
  render(await InventoryPage({ searchParams: Promise.resolve(params) }));
}

const attentionTable = () => screen.getByRole("table", { name: `${T}.attention.label` });
const allTable = () => screen.getByRole("table", { name: `${T}.all.label` });

function clubs(n: number, attention: boolean) {
  return Array.from({ length: n }, (_, i) =>
    summaryClub({
      club_id: 100 + i,
      name: `Club ${attention ? "Vega" : "Lira"} ${i + 1}`,
      attention,
      bad: attention ? 1 : 0,
      regular: 0,
    }),
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("Inventario de clubes — landing", () => {
  it("redirects old ?club=&section= links to the club page", async () => {
    await expect(renderPage({ club: "10", section: "101" })).rejects.toThrow(
      "REDIRECT:/dashboard/inventory/clubs/10?section=101",
    );
    expect(mockSummary).not.toHaveBeenCalled();
  });

  it("opens the club directly when only one is in reach", async () => {
    mockSummary.mockResolvedValue(summary([summaryClub()]));
    await expect(renderPage()).rejects.toThrow("REDIRECT:/dashboard/inventory/clubs/10");
  });

  it("shows up to 5 clubs that need attention and expands with «Ver todos»", async () => {
    const user = userEvent.setup();
    mockSummary.mockResolvedValue(summary([...clubs(7, true), ...clubs(2, false)]));
    await renderPage();
    expect(within(attentionTable()).getAllByRole("row")).toHaveLength(1 + 5);
    await user.click(screen.getByRole("button", { name: `${T}.attention.showAll|{"count":7}` }));
    expect(within(attentionTable()).getAllByRole("row")).toHaveLength(1 + 7);
    expect(within(allTable()).getAllByRole("row")).toHaveLength(1 + 9);
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.attention|{"count":7}`);
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.bad|{"count":7}`);
  });

  it("clubs that need attention come first in «Todos los clubes»", async () => {
    mockSummary.mockResolvedValue(summary([...clubs(1, false), ...clubs(1, true)]));
    await renderPage();
    const rows = within(allTable()).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveAttribute("data-club-id", "100");
    expect(within(rows[0]!).getByRole("link", { name: "Club Vega 1" })).toHaveAttribute(
      "href",
      "/dashboard/inventory/clubs/100",
    );
  });

  it("says no club needs attention with the mockup's empty text", async () => {
    mockSummary.mockResolvedValue(summary(clubs(2, false)));
    await renderPage();
    expect(screen.getAllByText(`${T}.attention.emptyTitle`).length).toBeGreaterThan(0);
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.none`);
  });

  it("single-field readers get no field select nor field column", async () => {
    mockSummary.mockResolvedValue(summary(clubs(2, false)));
    await renderPage();
    expect(screen.queryByRole("combobox", { name: `${T}.columns.field` })).not.toBeInTheDocument();
    expect(within(allTable()).queryByRole("columnheader", { name: `${T}.columns.field` })).not.toBeInTheDocument();
  });

  it("multi-field readers get the field select and ?field= narrows the clubs", async () => {
    const vega = summaryClub({ club_id: 2, name: "Club Vega", local_field: { local_field_id: 4, name: "Campo Vega" } });
    mockSummary.mockResolvedValue(summary([summaryClub(), vega], true));
    await renderPage({ field: "4" });
    expect(screen.getByRole("combobox", { name: `${T}.columns.field` })).toBeInTheDocument();
    expect(within(allTable()).getByRole("columnheader", { name: `${T}.columns.field` })).toBeInTheDocument();
    const rows = within(allTable()).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveAttribute("data-club-id", "2");
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.scopeField|{"count":1,"field":"Campo Vega"}`);
  });

  it("filters clubs by name and offers to clear the search", async () => {
    const user = userEvent.setup();
    mockSummary.mockResolvedValue(summary(clubs(3, false)));
    await renderPage();
    await user.type(screen.getByRole("searchbox", { name: `${T}.all.searchLabel` }), "zzz");
    expect((await screen.findAllByText(`${T}.all.searchEmpty`)).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: `${T}.all.clearSearch` })[0]!);
    expect(within(allTable()).getAllByRole("row")).toHaveLength(1 + 3);
  });

  it("shows the empty territory text when there are no clubs", async () => {
    mockSummary.mockResolvedValue(summary([]));
    await renderPage();
    expect(screen.getAllByText(`${T}.all.empty`).length).toBeGreaterThan(0);
  });

  it("an account without territory sees TerritoryUnconfigured", async () => {
    mockSummary.mockRejectedValue(new ApiError("Forbidden", 403, { code: "ADMIN_USER_SCOPE_MISSING" }));
    await renderPage();
    expect(screen.getByText("territory-unconfigured")).toBeInTheDocument();
  });

  it("a failed read shows the error inside each block with «Reintentar»", async () => {
    mockSummary.mockRejectedValue(new ApiError("Server", 500, null));
    await renderPage();
    expect(screen.getByTestId("finding")).toHaveTextContent(`${T}.finding.error`);
    expect(screen.getAllByText(`${T}.attention.error`).length).toBeGreaterThan(0);
    expect(screen.getAllByText(`${T}.finding.error`).length).toBeGreaterThan(1);
  });
});
