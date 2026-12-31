import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { TEST_MESSAGES } from "@/components/activities/test-messages";

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async (namespace: string) => (key: string) => {
    const path = `${namespace}.${key}`.split(".");
    let node: unknown = TEST_MESSAGES;
    for (const part of path) node = (node as Record<string, unknown>)?.[part];
    return typeof node === "string" ? node : path.join(".");
  },
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
}));

vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({}) }));
const canCapabilityMock = vi.fn();
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: () => true,
  canCapability: (...args: unknown[]) => canCapabilityMock(...args),
}));
vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({ title }: { title?: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/shared/error-state", () => ({
  ErrorState: ({ kind, description }: { kind: string; description?: string }) => (
    <div role="alert" data-kind={kind}>
      {description}
    </div>
  ),
}));
const detailProps = vi.fn();
vi.mock("@/components/activities/activity-detail", () => ({
  ActivityDetail: (props: Record<string, unknown>) => {
    detailProps(props);
    return <div data-testid="detail" />;
  },
}));

const getActivityMock = vi.fn();
vi.mock("@/lib/api/activities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/activities")>()),
  getActivity: (...args: unknown[]) => getActivityMock(...args),
}));
vi.mock("@/lib/api/catalogs", () => ({ listClubTypes: async () => [] }));
vi.mock("@/lib/club-context/load-clubs", () => ({
  loadClubContextClubs: async () => ({
    ok: true,
    clubs: [
      {
        club_id: 1,
        name: "Club Orión",
        sections: [{ club_section_id: 3, club_type_id: 2, name: "Conquistadores", club_type: { name: "Conquistadores" } }],
      },
    ],
  }),
}));
const fetchClubMock = vi.fn();
vi.mock("@/lib/clubs/fetch-detail", () => ({ fetchClubById: (...args: unknown[]) => fetchClubMock(...args) }));
const apiRequestMock = vi.fn();
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

import ActivityDetailPage from "./page";
import { ApiError } from "@/lib/api/client";

const ACTIVITY = {
  activity_id: 7,
  name: "Campamento de primavera",
  club_id: 1,
  club_type_id: 2,
  club_section_id: 3,
  activity_date: "2026-11-05",
  activity_time: "09:00",
  activity_place: "Camp Zacatecas",
  activity_type_id: 1,
  active: true,
  activity_series_id: 5,
};

beforeEach(() => {
  canCapabilityMock.mockReturnValue(true);
  getActivityMock.mockResolvedValue({ data: ACTIVITY });
  apiRequestMock.mockResolvedValue({ data: { activity_series_id: 5, name: "Serie", sessions: [] } });
  fetchClubMock.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function renderPage(search: Record<string, string> = {}) {
  render(await ActivityDetailPage({ params: Promise.resolve({ id: "7" }), searchParams: Promise.resolve(search) }));
  return detailProps.mock.calls.at(-1)?.[0] as Record<string, unknown>;
}

describe("ActivityDetailPage", () => {
  it("loads the detail with each section's roll and its series, and keeps the club in the back link", async () => {
    const props = await renderPage();

    expect(getActivityMock).toHaveBeenCalledWith(7, { include: "section_attendance" });
    expect(apiRequestMock).toHaveBeenCalledWith("/activity-series/5");
    expect(props.listHref).toBe("/dashboard/clubs/activities?club=1");
    expect(props.clubName).toBe("Club Orión");
    expect((props.activity as { club_id: number }).club_id).toBe(1);
    expect(props.quarterText).toMatch(/^Trimestre/);
    expect((props.quarter as { from: string }).from).toBe("2026-10-01");
    expect((props.series as { activity_series_id: number }).activity_series_id).toBe(5);
    expect(props.startRoll).toBe(false);
  });

  it("opens the roll when «Siguiente sin lista» lands with ?pasar=1", async () => {
    const props = await renderPage({ pasar: "1" });
    expect(props.startRoll).toBe(true);
  });

  it("gives a read-only reader no write capability and only the sections they cover", async () => {
    canCapabilityMock.mockReturnValue(false);
    fetchClubMock.mockResolvedValue({ sections_scope: "covered", club_sections: [] });

    const props = await renderPage();

    expect(props.capabilities).toEqual({ create: false, update: false, delete: false, attendance: false });
    expect(fetchClubMock).toHaveBeenCalledWith(1);
  });

  it("sends a missing or forbidden activity to not found", async () => {
    getActivityMock.mockRejectedValue(new ApiError("missing", 404, null));
    await expect(ActivityDetailPage({ params: Promise.resolve({ id: "7" }) })).rejects.toThrow("notFound");
  });

  it("shows the error state when the activity cannot load", async () => {
    getActivityMock.mockRejectedValue(new ApiError("down", 500, null));
    render(await ActivityDetailPage({ params: Promise.resolve({ id: "7" }) }));
    expect(screen.getByRole("alert")).toHaveTextContent(/No pudimos cargar la actividad/);
  });
});
