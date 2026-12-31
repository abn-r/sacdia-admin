import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../../../../messages/es.json";
import { RECENT_PAGES_KEY } from "@/lib/search/recent-pages";

const push = vi.fn();
let allowedPaths: string[] = [];
let counts: Record<string, number> = {};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  usePathname: () => "/dashboard",
}));
vi.mock("@/lib/auth/auth-context", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/lib/auth/require-page-access", () => ({
  canAccessDashboardPath: (_user: unknown, path: string) => allowedPaths.includes(path),
}));
let canOpenProfiles = false;
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: () => false,
  canCapability: () => canOpenProfiles,
}));
const listClubs = vi.fn();
const listAdminUsers = vi.fn();
vi.mock("@/lib/api/clubs", async (original) => ({
  ...(await original<typeof import("@/lib/api/clubs")>()),
  listClubs: (...args: unknown[]) => listClubs(...args),
}));
vi.mock("@/lib/api/admin-users", () => ({
  listAdminUsers: (...args: unknown[]) => listAdminUsers(...args),
}));
vi.mock("@/lib/auth/screen-catalog/use-screen-access", () => ({
  useScreenAccess: () => ({ subject: {} }),
}));
vi.mock("@/lib/auth/use-permissions", () => ({ usePermissions: () => ({ isPastorOnly: false }) }));
vi.mock("./sidebar-insights-context", () => ({
  useSidebarInsights: () => ({ scopeName: null, counts }),
}));
vi.mock("@/navigation/sidebar/use-sidebar-items", () => ({
  useSidebarItems: () => [
    {
      id: 1,
      label: "Pendientes",
      items: [
        { id: "requests-transfers", title: "Traslados", url: "/dashboard/requests/transfers" },
      ],
    },
    {
      id: 2,
      items: [{ id: "loose", title: "Suelta", url: "/dashboard/loose" }],
    },
  ],
}));

import { SearchDialog } from "./search-dialog";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);
Element.prototype.scrollIntoView = () => {};
import { openGlobalSearch } from "@/lib/search/open-search";

function renderDialog() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <SearchDialog />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("SearchDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    allowedPaths = [];
    counts = {};
    canOpenProfiles = false;
    listClubs.mockResolvedValue({ data: [], meta: { total: 0 } });
    listAdminUsers.mockResolvedValue({ items: [], meta: { total: 0 }, endpointAvailable: true });
  });
  afterEach(() => cleanup());

  it("opens from the sacdia:open-search event", async () => {
    renderDialog();
    expect(screen.queryByPlaceholderText("Buscar pantallas o acciones")).not.toBeInTheDocument();
    act(() => openGlobalSearch());
    expect(await screen.findByPlaceholderText("Buscar pantallas o acciones")).toBeInTheDocument();
    expect(screen.getByText("↑↓ moverse")).toBeInTheDocument();
  });

  it("puts ungrouped items under General, never Other", async () => {
    const user = userEvent.setup();
    renderDialog();
    act(() => openGlobalSearch());
    await user.type(screen.getByPlaceholderText("Buscar pantallas o acciones"), "Suelta");
    expect(await screen.findByText("General")).toBeInTheDocument();
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
  });

  it("shows only the actions the user can access", async () => {
    allowedPaths = ["/dashboard/users/new"];
    renderDialog();
    act(() => openGlobalSearch());
    expect(await screen.findByText("Agregar usuario")).toBeInTheDocument();
    expect(screen.queryByText("Nuevo club")).not.toBeInTheDocument();
    expect(screen.queryByText("Nueva actividad")).not.toBeInTheDocument();
  });

  it("lists recents that are still accessible and drops stale ones", async () => {
    window.localStorage.setItem(
      RECENT_PAGES_KEY,
      JSON.stringify([
        { href: "/dashboard/loose", label: "Suelta" },
        { href: "/dashboard/gone", label: "Ya no existe" },
      ]),
    );
    renderDialog();
    act(() => openGlobalSearch());
    expect(await screen.findByText("Recientes")).toBeInTheDocument();
    expect(screen.getByText("Suelta")).toBeInTheDocument();
    expect(screen.queryByText("Ya no existe")).not.toBeInTheDocument();
  });

  it("stores a page in recents when it is opened from the search", async () => {
    const user = userEvent.setup();
    renderDialog();
    act(() => openGlobalSearch());
    await user.type(await screen.findByPlaceholderText("Buscar pantallas o acciones"), "Suelta");
    await user.click(await screen.findByText("Suelta"));
    expect(push).toHaveBeenCalledWith("/dashboard/loose");
    expect(JSON.parse(window.localStorage.getItem(RECENT_PAGES_KEY) ?? "[]")).toEqual([
      { href: "/dashboard/loose", label: "Suelta" },
    ]);
  });

  it("shows queues with a count under Por atender", async () => {
    counts = { "requests-transfers": 4 };
    renderDialog();
    act(() => openGlobalSearch());
    expect(await screen.findByText("Por atender")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  describe("clubs and people", () => {
    const club = {
      club_id: 13,
      name: "Águilas",
      districts: { name: "Distrito Norte" },
      local_fields: { name: "Campo Sur" },
    };
    const person = {
      user_id: "u-9",
      name: "Mateo",
      paternal_last_name: "Herrera",
      active: false,
      club_assignments: [{ club_name: "Club Orión" }],
    };

    async function search(placeholder: string, text: string) {
      const user = userEvent.setup();
      renderDialog();
      act(() => openGlobalSearch());
      await user.type(await screen.findByPlaceholderText(placeholder), text);
      return user;
    }

    it("finds clubs the API matched even when the accents differ", async () => {
      allowedPaths = ["/dashboard/clubs"];
      listClubs.mockResolvedValue({ data: [club], meta: { total: 1 } });
      const user = await search("Buscar pantallas o clubes", "aguilas");
      await user.click(await screen.findByText("Águilas"));
      expect(listClubs).toHaveBeenLastCalledWith({
        search: "aguilas",
        active: true,
        page: 1,
        limit: 5,
      });
      expect(push).toHaveBeenCalledWith("/dashboard/clubs/13");
    });

    it("does not bury a club under pages that only share loose letters", async () => {
      allowedPaths = ["/dashboard/clubs"];
      listClubs.mockResolvedValue({ data: [club], meta: { total: 1 } });
      // "Suelta" and "Traslados" contain the letters s-t-a in order.
      const user = await search("Buscar pantallas o clubes", "sta");
      await screen.findByText("Águilas");
      expect(screen.queryByText("Suelta")).not.toBeInTheDocument();
      await user.keyboard("{Enter}");
      expect(push).toHaveBeenCalledWith("/dashboard/clubs/13");
    });

    it("finds people, tells them apart and never stores them in recents", async () => {
      allowedPaths = ["/dashboard/users"];
      canOpenProfiles = true;
      listAdminUsers.mockResolvedValue({
        items: [person],
        meta: { total: 1 },
        endpointAvailable: true,
      });
      const user = await search("Buscar pantallas, clubes o personas", "herrera mateo");
      expect(await screen.findByText("Club Orión")).toBeInTheDocument();
      expect(screen.getByText("Inactiva")).toBeInTheDocument();
      await user.click(screen.getByText("Mateo Herrera"));
      expect(push).toHaveBeenCalledWith("/dashboard/users/u-9");
      expect(window.localStorage.getItem(RECENT_PAGES_KEY)).toBeNull();
    });

    it("never asks for people when the viewer cannot open a profile", async () => {
      allowedPaths = ["/dashboard/clubs", "/dashboard/users"];
      await search("Buscar pantallas o clubes", "zzz");
      expect(
        await screen.findByText("No hay pantallas ni clubes activos con ese nombre."),
      ).toBeInTheDocument();
      expect(listAdminUsers).not.toHaveBeenCalled();
    });

    it("links to the full list when there are more results", async () => {
      allowedPaths = ["/dashboard/clubs"];
      listClubs.mockResolvedValue({ data: [club], meta: { total: 23 } });
      const user = await search("Buscar pantallas o clubes", "campo sur");
      await user.click(await screen.findByText("Ver los 23 clubes"));
      expect(push).toHaveBeenCalledWith("/dashboard/clubs?search=campo%20sur");
    });

    it("says the search failed instead of pretending nobody matched", async () => {
      allowedPaths = ["/dashboard/users"];
      canOpenProfiles = true;
      listAdminUsers.mockResolvedValue({ items: [], meta: null, endpointAvailable: false });
      await search("Buscar pantallas, clubes o personas", "zzz");
      expect(await screen.findByText(/No pudimos completar la búsqueda/)).toBeInTheDocument();
      expect(screen.queryByText(/No hay pantallas/)).not.toBeInTheDocument();
    });
  });
});
