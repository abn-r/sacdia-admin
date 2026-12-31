import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ActivityDetail, type ActivityDetailProps } from "./activity-detail";
import { TEST_MESSAGES } from "./test-messages";
import type { Activity } from "@/lib/api/activities";
import { periodOf } from "@/lib/activities/period";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/clubs/activities/7",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
const rosterMock = vi.fn();
vi.mock("@/lib/api/activities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/activities")>()),
  getAttendanceRoster: (...args: unknown[]) => rosterMock(...args),
  getActivitySeries: vi.fn(async () => ({ activity_series_id: 5, name: "Club de lectura", until_date: "2026-12-19", kind: "weekly", weekdays: [6], sessions: [] })),
  listActivitiesFromClient: vi.fn(async () => ({ data: [] })),
  getCurrentEcclesiasticalYearFromClient: vi.fn(async () => ({ year_id: 1, end_date: "2027-03-31" })),
}));

const TODAY = "2026-11-24";
const CONQ = 3;
const AVEN = 4;

const ACTIVITY: Activity = {
  activity_id: 7,
  name: "Caminata al cerro",
  club_id: 1,
  club_type_id: 2,
  club_section_id: CONQ,
  section_ids: [CONQ],
  lat: 0,
  long: 0,
  activity_place: "Cerro de la Silla",
  activity_type_id: 1,
  activity_type: { activity_type_id: 1, name: "Regular" },
  activity_date: "2026-11-07",
  activity_time: "08:00",
  platform: 0,
  active: true,
  attendees: ["u1", "u2"],
  section_attendance: [{ club_section_id: CONQ, present: 2, expected: 4 }],
  attendee_profiles: [
    { user_id: "u1", name: "Mateo Herrera", user_image: null },
    { user_id: "u2", name: "Lucía Paredes", user_image: null },
  ],
};

const NONE = { create: false, update: false, delete: false, attendance: false };
const ALL = { create: true, update: true, delete: true, attendance: true };

function renderDetail(props: Partial<ActivityDetailProps> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="es" messages={TEST_MESSAGES} timeZone="America/Mexico_City">
        <ActivityDetail
          activity={ACTIVITY}
          clubName="Club Orión"
          sections={[
            { id: CONQ, name: "Conquistadores", logoSrc: null },
            { id: AVEN, name: "Aventureros", logoSrc: null },
          ]}
          capabilities={ALL}
          today={TODAY}
          listHref="/dashboard/clubs/activities?club=1"
          quarter={periodOf("trimestre", "2026-11-07")}
          quarterText="Trimestre oct–dic 2026"
          series={null}
          startRoll={false}
          {...props}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ActivityDetail", () => {
  it("shows the read-only view with who came from the payload and never asks for the roster", () => {
    renderDetail({ capabilities: NONE });

    expect(screen.getByText("Solo lectura")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Corregir lista/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Más acciones" })).toBeNull();
    expect(screen.getByText("Mateo Herrera")).toBeInTheDocument();
    expect(screen.getByText("Lucía Paredes")).toBeInTheDocument();
    expect(rosterMock).not.toHaveBeenCalled();
  });

  it("lists who came A to Z, whatever order the payload has", () => {
    renderDetail({ capabilities: NONE });
    const names = screen.getAllByText(/^(Mateo Herrera|Lucía Paredes)$/).map((node) => node.textContent);
    expect(names).toEqual(["Lucía Paredes", "Mateo Herrera"]);
  });

  it("puts the state chip on the title line and reads the date as the mockup", () => {
    renderDetail({ capabilities: NONE });
    const heading = screen.getByRole("heading", { level: 1, name: "Caminata al cerro" });
    expect(heading.parentElement).toHaveTextContent("Lista pasada · 2 de 4");
    expect(screen.getByText("sábado 7 nov 2026")).toBeInTheDocument();
  });

  it("keeps «Pasar lista» in the header while the inline roll is open", async () => {
    rosterMock.mockResolvedValue({ activity_id: 7, members: [] });
    renderDetail({
      activity: { ...ACTIVITY, attendees: null, section_attendance: [{ club_section_id: CONQ, present: null, expected: 4 }] },
      startRoll: true,
    });
    expect(await screen.findByRole("button", { name: "Guardar lista" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pasar lista" })).toBeInTheDocument();
  });

  it("does not open the roll before the day, not even from a link", () => {
    renderDetail({
      activity: { ...ACTIVITY, activity_date: "2099-01-16", activity_end_date: null, attendees: null, section_attendance: [] },
      startRoll: true,
    });
    expect(screen.getByText(/La lista se pasa el día de la actividad/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar lista" })).toBeNull();
  });

  it("says who created it, and leaves the row out when the API does not send it", () => {
    renderDetail({ activity: { ...ACTIVITY, created_by_name: "Mateo Herrera" }, capabilities: NONE });
    const row = screen.getByText("Creada por").parentElement!;
    expect(row).toHaveTextContent("Mateo Herrera");
    cleanup();

    renderDetail({ capabilities: NONE });
    expect(screen.queryByText("Creada por")).toBeNull();
  });

  it("sums the attendance and says how it counts in the report", () => {
    renderDetail({ capabilities: NONE });

    const summary = screen.getByRole("region", { name: "Asistencia por sección" });
    expect(within(summary).getByText("50 % de la sección")).toBeInTheDocument();
    expect(within(summary).getByText("Faltaron")).toBeInTheDocument();
    expect(screen.getByText(/Así cuenta en el informe de Conquistadores, trimestre oct–dic 2026\./)).toBeInTheDocument();
  });

  it("offers «Pasar lista» for a past activity without a roll", async () => {
    rosterMock.mockResolvedValue({ activity_id: 7, members: [] });
    renderDetail({ activity: { ...ACTIVITY, attendees: null, section_attendance: [{ club_section_id: CONQ, present: null, expected: 4 }] } });

    expect(screen.getAllByText("Falta pasar lista").length).toBeGreaterThan(0);
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Pasar lista" })[0]!);
    expect(await screen.findByRole("button", { name: "Guardar lista" })).toBeInTheDocument();
  });

  it("names a series session and opens the series sheet", async () => {
    renderDetail({
      activity: { ...ACTIVITY, activity_series_id: 5, series: { activity_series_id: 5, kind: "weekly", interval_days: null, weekdays: [6], until_date: "2026-12-19" } },
    });

    expect(screen.getByText("Sesión de una serie")).toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Ver la serie" })[0]!);
    expect(await screen.findByText("Cada sesión es una actividad independiente, con su propia lista. Editar o eliminar una sesión no cambia las demás.")).toBeInTheDocument();
  });
});
