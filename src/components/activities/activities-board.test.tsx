import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ActivitiesBoard, type ActivitiesBoardProps } from "./activities-board";
import { ActivitiesBoardStateProvider } from "./activities-board-context";
import { TEST_MESSAGES } from "./test-messages";
import type { Activity } from "@/lib/api/activities";
import { periodOf } from "@/lib/activities/period";

const push = vi.fn();
const refresh = vi.fn();
let search = new URLSearchParams("club=1");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh }),
  usePathname: () => "/dashboard/clubs/activities",
  useSearchParams: () => search,
}));
const select = vi.fn();
vi.mock("@/lib/club-context/use-club-context", () => ({
  useClubContext: () => ({ clubId: 1, sectionId: null, select }),
}));
vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
const rosterMock = vi.fn();
const registerMock = vi.fn();
vi.mock("@/lib/api/activities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/activities")>()),
  getAttendanceRoster: (...args: unknown[]) => rosterMock(...args),
  registerAttendance: (...args: unknown[]) => registerMock(...args),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const TODAY = "2026-11-24";
const CONQ = 3;
const AVEN = 4;

function activity(id: number, partial: Partial<Activity> = {}): Activity {
  return {
    activity_id: id,
    name: `Actividad ${id}`,
    club_id: 1,
    club_type_id: 2,
    club_section_id: CONQ,
    section_ids: [CONQ],
    lat: 0,
    long: 0,
    activity_place: "Templo central",
    activity_type_id: 1,
    activity_type: { activity_type_id: 1, name: "Regular" },
    active: true,
    attendees: null,
    activity_time: "16:00",
    ...partial,
  };
}

const ROWS: Activity[] = [
  activity(1, {
    name: "Clase de nudos",
    activity_date: "2026-10-03",
    attendees: [],
    section_attendance: [{ club_section_id: CONQ, present: 9, expected: 12 }],
  }),
  activity(2, { name: "Caminata al cerro", activity_date: "2026-11-07" }),
  activity(3, { name: "Feria de salud", activity_date: TODAY }),
  activity(4, { name: "Campamento de unión", activity_date: "2026-12-05", section_ids: [CONQ, AVEN], is_joint: true }),
  activity(5, { name: "Juegos de Aventureros", club_section_id: AVEN, section_ids: [AVEN], activity_date: "2026-10-10" }),
];

const ALL_CAPS = { create: true, update: true, delete: true, attendance: true };

function renderBoard(props: Partial<ActivitiesBoardProps> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
    <NextIntlClientProvider locale="es" messages={TEST_MESSAGES} timeZone="America/Mexico_City">
      <ActivitiesBoardStateProvider>
        <ActivitiesBoard
          state="data"
          clubId={1}
          clubName="Club Orión"
          sections={[
            { id: CONQ, name: "Conquistadores", logoSrc: null },
            { id: AVEN, name: "Aventureros", logoSrc: null },
          ]}
          sectionId={null}
          defaultView="seccion"
          period={periodOf("trimestre", TODAY)}
          today={TODAY}
          rows={ROWS}
          upcoming={ROWS.filter((row) => (row.activity_date ?? "") >= TODAY)}
          capabilities={ALL_CAPS}
          {...props}
        />
      </ActivitiesBoardStateProvider>
    </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  search = new URLSearchParams("club=1");
  window.history.replaceState(null, "", "/dashboard/clubs/activities?club=1");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ActivitiesBoard", () => {
  it("sums the period of the whole club in the summary field", () => {
    renderBoard();

    const summary = screen.getByRole("list", { name: /Resumen de Todo el club/ });
    const cells = within(summary).getAllByRole("listitem");
    expect(cells[0]).toHaveTextContent("Actividades5");
    expect(cells[1]).toHaveTextContent("Con lista1");
    expect(cells[2]).toHaveTextContent("Falta pasar lista2");
    expect(cells[3]).toHaveTextContent("75 %");
  });

  it("shows one block per section with its counts on the section tabs", () => {
    renderBoard();

    expect(screen.getByRole("heading", { level: 2, name: /Conquistadores/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Aventureros/ })).toBeInTheDocument();
    const tabs = screen.getByRole("group", { name: "Sección" });
    expect(within(tabs).getByRole("button", { name: /Todas las secciones 5/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(tabs).getByRole("button", { name: /Conquistadores 4/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("picks a section through the shared club context", async () => {
    renderBoard();

    await userEvent.setup().click(screen.getByRole("button", { name: /Aventureros 2/ }));

    expect(select).toHaveBeenCalledWith(1, AVEN);
  });

  it("keeps only the missing rolls when «Falta pasar lista» is pressed", async () => {
    const user = userEvent.setup();
    renderBoard({ defaultView: "lista" });

    await user.click(screen.getByRole("button", { name: /Falta pasar lista/ }));

    expect(screen.getByRole("button", { name: /Falta pasar lista/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Caminata al cerro" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Clase de nudos" })).toBeNull();
    expect(screen.getByRole("button", { name: /Solo falta pasar lista/ })).toBeInTheDocument();
  });

  it("switches the view in place and remembers it", async () => {
    renderBoard();

    await userEvent.setup().click(screen.getByRole("button", { name: "Calendario" }));

    expect(window.location.search).toContain("vista=calendario");
    expect(document.cookie).toContain("sacdia_admin_activities_view=calendario");
    expect(push).not.toHaveBeenCalled();
  });

  it("moves the period through the router, keeping the view", async () => {
    search = new URLSearchParams("club=1&vista=lista");
    renderBoard();

    await userEvent.setup().click(screen.getByRole("button", { name: "Trimestre siguiente" }));

    expect(push).toHaveBeenCalledWith(
      "/dashboard/clubs/activities?club=1&vista=lista&periodo=trimestre&fecha=2027-01-01",
      { scroll: false },
    );
  });

  it("disables «Hoy» while the shown period already holds today", () => {
    renderBoard();
    expect(screen.getByRole("button", { name: "Hoy" })).toBeDisabled();
  });

  it("lists the period in «Lista» with month rows and sortable columns", async () => {
    search = new URLSearchParams("club=1&vista=lista");
    renderBoard();

    const table = screen.getByRole("table");
    expect(within(table).getByRole("columnheader", { name: /Octubre 2026/ })).toBeInTheDocument();
    await userEvent.setup().click(within(table).getByRole("button", { name: "Actividad, cambiar el orden" }));
    expect(within(table).queryByRole("columnheader", { name: /Octubre 2026/ })).toBeNull();
    expect(screen.getByText(/ordenadas por nombre/)).toBeInTheDocument();
  });

  it("takes the roll in a sheet and keeps the people who are not on the roster", async () => {
    const user = userEvent.setup();
    rosterMock.mockResolvedValue({
      activity_id: 2,
      members: [
        { user_id: "u1", name: "Mateo Herrera", user_image: null, rsvp: null, confirmed: false, club_section_id: CONQ, club_section_ids: [CONQ], sections: [{ club_section_id: CONQ, role_name: "member", class_name: "Amigo" }] },
        { user_id: "u2", name: "Lucía Paredes", user_image: null, rsvp: null, confirmed: false, club_section_id: CONQ, club_section_ids: [CONQ], sections: [{ club_section_id: CONQ, role_name: "counselor", class_name: null }] },
      ],
    });
    registerMock.mockResolvedValue({});
    renderBoard({
      rows: ROWS.map((row) =>
        row.activity_id === 2
          ? { ...row, attendees: ["gone"], section_attendance: [{ club_section_id: CONQ, present: null, expected: 2 }] }
          : row,
      ),
    });

    await user.click(screen.getAllByRole("button", { name: /Pasar lista: Caminata al cerro/ })[0]!);
    const sheet = await screen.findByRole("dialog");
    expect(await within(sheet).findByText("Mateo Herrera")).toBeInTheDocument();
    expect(within(sheet).getByText("Amigo")).toBeInTheDocument();
    expect(within(sheet).getByText("Consejero")).toBeInTheDocument();
    await user.click(within(sheet).getByRole("checkbox", { name: /Mateo Herrera/ }));
    expect(within(sheet).getByText("1 de 2 presentes")).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Guardar lista" }));

    expect(registerMock).toHaveBeenCalledWith(2, { user_ids: ["u1", "gone"] });
    expect(refresh).toHaveBeenCalled();
    const bar = await screen.findByRole("region", { name: "Lista guardada" });
    expect(within(bar).getByText(/Queda 1 actividad sin lista en el trimestre/)).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: /Siguiente sin lista/ })).toBeInTheDocument();
  });

  it("never offers the roll, nor asks for the roster, without the attendance capability", () => {
    renderBoard({ capabilities: { ...ALL_CAPS, attendance: false } });
    expect(screen.queryByRole("button", { name: /Pasar lista:/ })).toBeNull();
    expect(rosterMock).not.toHaveBeenCalled();
  });

  it("shows the members of each section and the series rule", () => {
    renderBoard({
      sectionMembers: [{ club_section_id: CONQ, members: 32 }],
      rows: [
        ...ROWS,
        activity(9, {
          name: "Club de lectura",
          activity_date: "2026-10-17",
          activity_series_id: 4,
          series: { activity_series_id: 4, kind: "weekly", interval_days: null, weekdays: [6], until_date: "2026-12-19" },
        }),
      ],
    });

    expect(screen.getByText("32 miembros")).toBeInTheDocument();
    expect(screen.getByText("Serie semanal")).toBeInTheDocument();
  });

  it("opens the detail from anywhere on the row", async () => {
    search = new URLSearchParams("club=1&vista=lista");
    renderBoard();

    const row = screen.getByRole("link", { name: "Clase de nudos" }).closest("tr")!;
    await userEvent.setup().click(within(row).getAllByRole("cell")[0]!);

    expect(push).toHaveBeenCalledWith("/dashboard/clubs/activities/1");
  });

  it("shows how a section comes out in the report", async () => {
    const user = userEvent.setup();
    renderBoard({ sectionId: CONQ });

    await user.click(screen.getAllByRole("button", { name: "Ver cómo sale en el informe" })[0]!);

    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Así sale en el informe")).toBeInTheDocument();
    const rows = within(sheet).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Clase de nudos9");
    expect(within(sheet).getByText(/con «—»: no tienen lista o todavía no ocurren/)).toBeInTheDocument();
  });

  it("gives a read-only reader only «Ver detalle» and «Ver la serie»", async () => {
    const user = userEvent.setup();
    renderBoard({
      capabilities: { create: false, update: false, delete: false, attendance: false },
      rows: [activity(7, { name: "Reunión directiva", activity_date: "2026-11-01", activity_series_id: 2 })],
      upcoming: [],
    });

    expect(screen.queryByRole("link", { name: /Nueva en/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Acciones de Reunión directiva/ }));
    const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual(["Ver detalle", "Ver la serie"]);
  });

  it("shows the period empty state and the empty club state", () => {
    renderBoard({ rows: [], upcoming: [] });
    expect(screen.getAllByText("Sin actividades en el trimestre").length).toBeGreaterThan(0);
    cleanup();

    renderBoard({ state: "empty" });
    expect(screen.getByText("Club Orión todavía no tiene actividades")).toBeInTheDocument();
  });

  it("shows the error state with a retry", () => {
    renderBoard({ state: "error", error: { kind: "error" } });

    expect(screen.getByText(/Puede que haya actividades en este periodo/)).toBeInTheDocument();
  });

  it("draws the calendar month with its missing rolls", () => {
    search = new URLSearchParams("club=1&vista=calendario");
    renderBoard();

    const months = screen.getByRole("group", { name: "Mes del calendario" });
    expect(within(months).getByRole("button", { name: /Noviembre/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Caminata al cerro, .*falta pasar lista/ })).toBeInTheDocument();
  });
});
