import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { TEST_MESSAGES } from "@/components/activities/test-messages";

function lookup(namespace: string, key: string) {
  const path = `${namespace}.${key}`.split(".");
  let node: unknown = TEST_MESSAGES;
  for (const part of path) node = (node as Record<string, unknown>)?.[part];
  return typeof node === "string" ? node : path.join(".");
}

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async (namespace: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(namespace, key).replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? "")),
}));
const cookieValues = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (cookieValues.has(name) ? { value: cookieValues.get(name) } : undefined) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({}) }));
const capabilityMock = vi.fn<(user: unknown, screen: string, capability: string) => boolean>();
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: () => true,
  canCapability: (user: unknown, screen: string, capability: string) => capabilityMock(user, screen, capability),
}));
vi.mock("@/lib/auth/territory-scope", () => ({
  resolveAdminTerritoryScope: () => ({}),
  canAdminFilterByLocalField: () => false,
  listLocalFieldsForTerritory: async () => [],
}));
vi.mock("@/lib/api/catalogs", () => ({ listClubTypes: async () => [] }));

const loadClubsMock = vi.fn();
vi.mock("@/lib/club-context/load-clubs", () => ({ loadClubContextClubs: (...args: unknown[]) => loadClubsMock(...args) }));
const fetchClubMock = vi.fn();
vi.mock("@/lib/clubs/fetch-detail", () => ({ fetchClubById: (...args: unknown[]) => fetchClubMock(...args) }));

vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({ title, description, actions }: { title?: string; description?: string; actions?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      <p data-testid="description">{description}</p>
      {actions}
    </header>
  ),
}));
vi.mock("@/components/shared/club-context-bar", () => ({
  ClubContextBar: ({ clubId }: { clubId: number | null }) => <div data-testid="bar" data-club={clubId ?? ""} />,
  ClubPickList: () => <div data-testid="pick-list" />,
}));
vi.mock("@/components/shared/error-state", () => ({
  ErrorState: ({ kind, description }: { kind: string; description?: string }) => (
    <div role="alert" data-kind={kind}>
      {description}
    </div>
  ),
}));

type BoardProps = {
  sections: Array<{ id: number; name: string }>;
  sectionId: number | null;
  defaultView: string;
  period: { kind: string; from: string; to: string };
  capabilities: Record<string, boolean>;
};
const boardProps = vi.fn<(props: BoardProps) => void>();
vi.mock("./board-data", () => ({
  BoardData: (props: BoardProps) => {
    boardProps(props);
    return <div data-testid="board" />;
  },
}));
vi.mock("@/components/activities/activities-board", () => ({ ActivitiesBoard: () => <div data-testid="skeleton" /> }));

import ClubActivitiesPage from "./page";
import { ApiError } from "@/lib/api/client";

const section = (id: number, name: string) => ({ club_section_id: id, club_type_id: id, name, club_type: { name } });
const CLUB = { club_id: 1, name: "Club Orión", sections: [section(3, "Conquistadores"), section(4, "Aventureros")] };

beforeEach(() => {
  loadClubsMock.mockResolvedValue({ ok: true, clubs: [CLUB] });
  capabilityMock.mockReturnValue(true);
  fetchClubMock.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  cookieValues.clear();
  vi.clearAllMocks();
});

async function renderPage(search: Record<string, string> = {}) {
  render(await ClubActivitiesPage({ searchParams: Promise.resolve(search) }));
}

function lastBoard(): BoardProps {
  const call = boardProps.mock.calls.at(-1);
  if (!call) throw new Error("board not rendered");
  return call[0];
}

describe("ClubActivitiesPage", () => {
  it("lists the clubs to pick from when none is chosen", async () => {
    loadClubsMock.mockResolvedValue({ ok: true, clubs: [CLUB, { ...CLUB, club_id: 2, name: "Club Cedros" }] });

    await renderPage();

    expect(screen.getByTestId("pick-list")).toBeInTheDocument();
    expect(boardProps).not.toHaveBeenCalled();
  });

  it("opens the chosen club on «Por sección» and the current quarter, with a way to create", async () => {
    await renderPage({ club: "1" });

    expect(screen.getByTestId("description")).toHaveTextContent("Club Orión");
    expect(screen.getByRole("link", { name: /Nueva actividad/ })).toHaveAttribute("href", "/dashboard/clubs/activities/new?club=1");
    expect(lastBoard()).toMatchObject({ defaultView: "seccion", sectionId: null, period: { kind: "trimestre" } });
    expect(lastBoard().sections.map((item) => item.name)).toEqual(["Conquistadores", "Aventureros"]);
  });

  it("reads the period from the URL and the remembered view from the cookie", async () => {
    cookieValues.set("sacdia_admin_activities_view", "lista");

    await renderPage({ club: "1", section: "4", periodo: "mes", fecha: "2026-02-10" });

    expect(lastBoard()).toMatchObject({
      defaultView: "lista",
      sectionId: 4,
      period: { kind: "mes", from: "2026-02-01", to: "2026-02-28" },
    });
    expect(screen.getByRole("link", { name: /Nueva actividad/ })).toHaveAttribute(
      "href",
      "/dashboard/clubs/activities/new?club=1&section=4",
    );
  });

  it("passes each capability and marks a read-only reader", async () => {
    capabilityMock.mockReturnValue(false);

    await renderPage({ club: "1" });

    expect(lastBoard().capabilities).toEqual({ create: false, update: false, delete: false, attendance: false });
    expect(screen.getByText("Solo lectura")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Nueva actividad/ })).toBeNull();
  });

  it("shows a coordinator only the sections they cover", async () => {
    capabilityMock.mockReturnValue(false);
    fetchClubMock.mockResolvedValue({ club_id: 1, sections_scope: "covered", club_sections: [{ club_section_id: 4 }] });

    await renderPage({ club: "1" });

    expect(fetchClubMock).toHaveBeenCalledWith(1);
    expect(lastBoard().sections.map((item) => item.id)).toEqual([4]);
  });

  it("does not read the club detail for who can write", async () => {
    await renderPage({ club: "1" });

    expect(fetchClubMock).not.toHaveBeenCalled();
  });

  it("says so when the clubs fail to load", async () => {
    loadClubsMock.mockResolvedValue({ ok: false, error: new ApiError("down", 503, null), message: null });

    await renderPage({ club: "1" });

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(boardProps).not.toHaveBeenCalled();
  });
});
