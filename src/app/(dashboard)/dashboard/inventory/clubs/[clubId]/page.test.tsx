import React from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockOverview = vi.fn();
const mockHistory = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockRefresh = vi.fn();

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
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: mockRefresh, back: vi.fn() }),
  usePathname: () => "/dashboard/inventory/clubs/10",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u-1" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/shared/territory-unconfigured", () => ({
  TerritoryUnconfigured: () => <p>territory-unconfigured</p>,
}));
vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({
    title,
    description,
    breadcrumbs,
    actions,
  }: {
    title?: string;
    description?: React.ReactNode;
    breadcrumbs?: Array<{ label: string; href?: string }>;
    actions?: React.ReactNode;
  }) => (
    <header>
      {breadcrumbs ? <nav aria-label="crumbs">{breadcrumbs.map((b) => b.label).join(" › ")}</nav> : null}
      {title ? <h1>{title}</h1> : null}
      <div data-testid="finding">{description}</div>
      <div data-testid="actions">{actions}</div>
    </header>
  ),
}));
vi.mock("@/lib/api/inventory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/inventory")>()),
  getInventoryClubOverview: (...a: unknown[]) => mockOverview(...a),
  getInventoryHistory: (...a: unknown[]) => mockHistory(...a),
  updateInventoryItem: (...a: unknown[]) => mockUpdate(...a),
  deleteInventoryItem: (...a: unknown[]) => mockDelete(...a),
}));

import { ApiError } from "@/lib/api/client";
import { orionOverview } from "@/lib/inventory/__fixtures__/inventory";
import InventoryClubPage from "./page";

const C = "inventory.club";
const I = "inventory.item";
const ADMIN = { can_create: true, can_update: true, can_delete: true };
const ASSISTANT = { can_create: true, can_update: true, can_delete: false };
const TERRITORY = { can_create: false, can_update: false, can_delete: false };

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
});

async function renderClub(params: Record<string, string> = {}, clubId = "10") {
  render(await InventoryClubPage({ params: Promise.resolve({ clubId }), searchParams: Promise.resolve(params) }));
}

const conquistadores = () => screen.getByRole("table", { name: `${C}.section.tableLabel|{"section":"Conquistadores"}` });
const itemRows = () => within(conquistadores()).getAllByRole("row").filter((r) => r.hasAttribute("data-item-id"));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/dashboard/inventory/clubs/10");
  mockHistory.mockResolvedValue([]);
  mockUpdate.mockResolvedValue({});
});
afterEach(() => cleanup());

describe("Inventario del club — per viewer", () => {
  it("an editor sees register, the per-section links, row editors and the delete action", async () => {
    const user = userEvent.setup();
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub();
    expect(screen.getByRole("navigation", { name: "crumbs" })).toHaveTextContent("inventory.landing.breadcrumb › Club Orión");
    expect(screen.getByTestId("finding")).toHaveTextContent("Campo Orión");
    expect(within(screen.getByTestId("actions")).getByRole("button", { name: `${C}.register` })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${C}.section.newIn|{"section":"Aventureros"}` })).toHaveAttribute(
      "href",
      "/dashboard/inventory/new?club=10&section=102",
    );
    expect(screen.queryByText(`${C}.readOnly`)).not.toBeInTheDocument();
    expect(screen.getByText(`${C}.footer`)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: `${C}.condition.trigger|{"condition":"inventory.condition.malo","name":"Linterna recargable"}` }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: `${C}.menu.label|{"name":"Linterna recargable"}` }));
    expect(await screen.findByRole("menuitem", { name: `${C}.menu.delete` })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: `${C}.menu.edit` })).toHaveAttribute(
      "href",
      "/dashboard/inventory/2/edit?club=10&section=101",
    );
  });

  it("the assistant edits but gets the reason instead of «Eliminar…»", async () => {
    const user = userEvent.setup();
    mockOverview.mockResolvedValue(orionOverview(ASSISTANT));
    await renderClub();
    await user.click(screen.getByRole("button", { name: `${C}.menu.label|{"name":"Linterna recargable"}` }));
    expect(await screen.findByText(`${C}.menu.deleteWhy`)).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: `${C}.menu.delete` })).not.toBeInTheDocument();
  });

  it("territorial readers get no controls at all, only the read-only line", async () => {
    mockOverview.mockResolvedValue(orionOverview(TERRITORY));
    await renderClub();
    expect(screen.getByText(`${C}.readOnly`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: `${C}.register` })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /section\.newIn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /condition\.trigger/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /amount\.trigger/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /menu\.label/ })).not.toBeInTheDocument();
    expect(screen.queryByText(`${C}.footer`)).not.toBeInTheDocument();
  });

  it("orders rows Malo → Regular → Bueno inside each category and says when a section is empty", async () => {
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub();
    expect(itemRows().map((r) => r.getAttribute("data-item-id"))).toEqual(["3", "1", "2"]);
    expect(screen.getByText(`${C}.section.emptyTitle|{"section":"Aventureros"}`)).toBeInTheDocument();
    expect(screen.getByText(`${C}.section.emptyTextCreate`)).toBeInTheDocument();
  });
});

describe("Inventario del club — filters", () => {
  it("filters by condition, keeps it in the URL and clears", async () => {
    const user = userEvent.setup();
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub();
    const segment = screen.getByRole("radiogroup", { name: `${C}.filters.condition` });
    await user.click(within(segment).getByRole("radio", { name: "inventory.condition.malo 1" }));
    expect(itemRows().map((r) => r.getAttribute("data-item-id"))).toEqual(["2"]);
    expect(screen.getByText(`${C}.filters.matching|{"count":1}`)).toBeInTheDocument();
    await waitFor(() => expect(window.location.search).toBe("?condition=malo"));
    expect(screen.getByText(`${C}.section.emptyTitle|{"section":"Aventureros"}`)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: `${C}.filters.clear` }));
    expect(itemRows()).toHaveLength(3);
    await waitFor(() => expect(window.location.search).toBe(""));
  });

  it("reads ?q= and the counts follow the search", async () => {
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub({ q: "lt-778" });
    expect(itemRows().map((r) => r.getAttribute("data-item-id"))).toEqual(["2"]);
    const segment = screen.getByRole("radiogroup", { name: `${C}.filters.condition` });
    expect(within(segment).getByRole("radio", { name: `${C}.filters.all 1` })).toBeInTheDocument();
    expect(within(segment).getByRole("radio", { name: "inventory.condition.bueno 0" })).toBeInTheDocument();
  });
});

describe("Inventario del club — quick edits", () => {
  it("changes the condition from the row popover", async () => {
    const user = userEvent.setup();
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub();
    await user.click(
      screen.getByRole("button", { name: `${C}.condition.trigger|{"condition":"inventory.condition.malo","name":"Linterna recargable"}` }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "inventory.condition.regular" }));
    await user.click(within(dialog).getByRole("button", { name: `${C}.save` }));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(2, { condition: "regular" }));
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows the territory message inside the popover when the API refuses", async () => {
    const user = userEvent.setup();
    mockUpdate.mockRejectedValue(new ApiError("Forbidden", 403, { code: "INVENTORY_TERRITORY_READ_ONLY" }));
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub();
    await user.click(
      screen.getByRole("button", { name: `${C}.condition.trigger|{"condition":"inventory.condition.malo","name":"Linterna recargable"}` }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: "inventory.condition.bueno" }));
    await user.click(within(dialog).getByRole("button", { name: `${C}.save` }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(`${C}.errors.territoryReadOnly`);
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe("Inventario del club — item sheet", () => {
  it("?item= opens the sheet with its history; readers get the read-only foot", async () => {
    mockHistory.mockResolvedValue([
      {
        history_id: 1,
        action: "UPDATE",
        field_changed: "condition",
        old_value: "regular",
        new_value: "malo",
        performed_by: { user_id: "u-2", name: "Mateo", paternal_last_name: "Herrera", avatar_url: null },
        created_at: "2026-12-05T10:00:00Z",
      },
    ]);
    mockOverview.mockResolvedValue(orionOverview(TERRITORY));
    await renderClub({ item: "2" });
    const sheet = await screen.findByRole("dialog", { name: "Linterna recargable" });
    expect(mockHistory).toHaveBeenCalledWith(2);
    expect(await within(sheet).findByText(`${I}.fields.condition:`)).toBeInTheDocument();
    expect(within(sheet).getByText(`${I}.readOnly`)).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: new RegExp(`${I}.delete`) })).not.toBeInTheDocument();
    expect(within(sheet).queryByRole("link", { name: new RegExp(`${I}.edit`) })).not.toBeInTheDocument();
  });

  it("editors get «Editar todo» and «Eliminar…»; the assistant gets the reason", async () => {
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub({ item: "2" });
    let sheet = await screen.findByRole("dialog", { name: "Linterna recargable" });
    expect(within(sheet).getByRole("link", { name: new RegExp(`${I}.edit`) })).toHaveAttribute(
      "href",
      "/dashboard/inventory/2/edit?club=10&section=101",
    );
    expect(within(sheet).getByRole("button", { name: new RegExp(`${I}.delete`) })).toBeInTheDocument();
    cleanup();

    mockOverview.mockResolvedValue(orionOverview(ASSISTANT));
    await renderClub({ item: "2" });
    sheet = await screen.findByRole("dialog", { name: "Linterna recargable" });
    expect(within(sheet).queryByRole("button", { name: new RegExp(`${I}.delete`) })).not.toBeInTheDocument();
    expect(within(sheet).getByText(`${I}.deleteWhy`)).toBeInTheDocument();
  });

  it("a history failure shows inside the sheet with «Reintentar»", async () => {
    mockHistory.mockRejectedValueOnce(new ApiError("Server", 500, null)).mockResolvedValueOnce([]);
    mockOverview.mockResolvedValue(orionOverview(ADMIN));
    await renderClub({ item: "1" });
    const sheet = await screen.findByRole("dialog", { name: "Casa de campaña 4 personas" });
    expect(await within(sheet).findByText(`${I}.history.error`)).toBeInTheDocument();
  });
});

describe("Inventario del club — failures", () => {
  it("an unknown club shows not-found with the way back to «Inventario»", async () => {
    mockOverview.mockRejectedValue(new ApiError("Not found", 404, { code: "CLUB_NOT_FOUND" }));
    await renderClub({}, "999");
    expect(screen.getByText(`${C}.notFound.title`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${C}.notFound.back` })).toHaveAttribute("href", "/dashboard/inventory");
  });

  it("an account without territory sees TerritoryUnconfigured", async () => {
    mockOverview.mockRejectedValue(new ApiError("Forbidden", 403, { code: "ADMIN_USER_SCOPE_MISSING" }));
    await renderClub();
    expect(screen.getByText("territory-unconfigured")).toBeInTheDocument();
  });

  it("other failures show the error with «Reintentar»", async () => {
    mockOverview.mockRejectedValue(new ApiError("Server", 500, null));
    await renderClub();
    expect(screen.getByText(`${C}.error.title`)).toBeInTheDocument();
  });

  it("a non-numeric club id is a 404", async () => {
    await expect(renderClub({}, "abc")).rejects.toThrow("NOT_FOUND");
  });
});
