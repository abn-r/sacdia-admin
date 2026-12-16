import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { InvestitureRequest, InvestitureRequestPerson } from "@/lib/api/investiture-requests";

const mockPush = vi.hoisted(() => vi.fn());
const mockReplace = vi.hoisted(() => vi.fn());
const mockSearch = vi.hoisted(() => ({ value: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, refresh: vi.fn() }),
  usePathname: () => "/dashboard/investiture-requests",
  useSearchParams: () => new URLSearchParams(mockSearch.value),
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

import { RequestsListClientPage } from "./requests-list-client-page";

// Tuesday 15 Dec 2026, midday in Mexico City.
const NOW = "2026-12-15T18:00:00.000Z";
const WINDOW = { start_date: "2026-12-01", end_date: "2026-12-20", state: "open" as const };

function person(id: string, date: string, status: InvestitureRequestPerson["status"] = "PENDING"): InvestitureRequestPerson {
  return {
    person_id: id,
    user_id: `u-${id}`,
    user_name: `Persona ${id}`,
    class_id: 1,
    class_name: "Amigo",
    section_name: null,
    enrollment_id: 1,
    investiture_date: date,
    status,
    can_authorize: true,
    authorization_comment: null,
    rejection_reason: null,
    system_reason: null,
    resolution_code: null,
    resolved_by_id: null,
    resolved_by_name: null,
    date_changed_by_id: null,
    date_changed_at: null,
  };
}

function request(id: string, club: string, people: InvestitureRequestPerson[], extra: Partial<InvestitureRequest> = {}): InvestitureRequest {
  return {
    request_id: id,
    club_section_id: 1,
    ecclesiastical_year_id: 7,
    club_name: club,
    section_name: "Conquistadores",
    district_name: "Distrito Norte",
    district_id: 1,
    created_at: "2026-12-08T10:00:00.000Z",
    window: WINDOW,
    created_by: { user_id: "x", name: "Ana Pérez", club_role: "director" },
    authorizers: { field: true, pastors: [{ user_id: "p", name: "Ptr. Ruiz" }] },
    people,
    ...extra,
  };
}

const overdue = request("r-over", "Club Cedros", [person("a", "2026-12-12"), person("b", "2026-12-12")]);
const soon = request("r-soon", "Club Orión", [person("c", "2026-12-19"), person("d", "2026-12-19", "INVESTED")], {
  section_name: "Aventureros",
  district_id: 2,
  district_name: "Distrito Sur",
});
const done = request(
  "r-done",
  "Club Faro",
  [person("f", "2026-12-05", "INVESTED"), person("g", "2026-12-05", "INVESTED"), person("h", "2026-12-05", "REJECTED_BY_PERSON")],
  { last_resolved_at: "2026-12-10T12:00:00.000Z" },
);

const years = [
  { ecclesiastical_year_id: 7, name: "2026", start_date: "2026-01-01", end_date: "2026-12-31", active: true },
];

function renderPage(props: Partial<React.ComponentProps<typeof RequestsListClientPage>> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <RequestsListClientPage
        requests={[overdue, soon, done]}
        yearId={7}
        years={years}
        loadError={null}
        nowIso={NOW}
        viewer="field"
        canViewRequests
        canReadWindow
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

describe("RequestsListClientPage", () => {
  beforeEach(() => {
    mockSearch.value = "";
    mockPush.mockReset();
    mockReplace.mockReset();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => cleanup());

  it("opens with one sentence, no tiles: who waits, when the window closes, what already passed", () => {
    renderPage();
    const lead = document.querySelector('[data-slot="investiture-lead"]');
    expect(lead?.textContent).toContain("3 personas de 2 secciones esperan tu decisión.");
    expect(lead?.textContent).toContain("La ventana cierra el domingo 20 dic, en 5 días.");
    expect(lead?.textContent).toContain("Una investidura ya pasó sin decisión.");
  });

  it("shows the window link only when the viewer can read the window", () => {
    renderPage({ canReadWindow: false });
    expect(screen.queryByRole("link", { name: "Ventana y pastores" })).toBeNull();
    cleanup();
    renderPage();
    expect(screen.getByRole("link", { name: "Ventana y pastores" })).toHaveAttribute(
      "href",
      "/dashboard/configuration/investiture",
    );
  });

  it("agenda: one header per real day with its people, the Hoy line and the window line", () => {
    renderPage();
    const table = screen.getByRole("table", { name: "Solicitudes por decidir" });
    const days = Array.from(table.querySelectorAll("[data-day]")).map((node) => node.getAttribute("data-day"));
    expect(days).toEqual(["2026-12-12", "2026-12-19"]);
    expect(within(table).getByText("sábado 12 dic")).toBeTruthy();
    expect(within(table).getByText("vencida, hace 3 días")).toBeTruthy();
    expect(within(table).getByText("2 personas")).toBeTruthy();
    expect(within(table).getByText("1 persona")).toBeTruthy();
    expect(within(table).getByText("Hoy, martes 15 dic")).toBeTruthy();
    expect(within(table).getByText("domingo 20 dic: cierra la ventana")).toBeTruthy();
    expect(table.textContent).toContain("2 por decidir de 2");
  });

  it("tabs show counts and Resueltas lists the outcome and the resolve date", async () => {
    mockSearch.value = "tab=resolved";
    renderPage();
    expect(screen.getByRole("tab", { name: /Por decidir/ })).toHaveTextContent("2");
    const table = screen.getByRole("table", { name: "Solicitudes resueltas" });
    expect(within(table).getByText("2 investidos · 1 rechazado")).toBeTruthy();
    expect(within(table).getByText("Resuelta el jue 10 dic")).toBeTruthy();
    expect(within(table).getByRole("link", { name: "Ver" })).toHaveAttribute(
      "href",
      "/dashboard/investiture-requests/r-done",
    );
  });

  it("by section: groups by district with who authorizes", () => {
    mockSearch.value = "vista=seccion";
    renderPage();
    const table = screen.getByRole("table", { name: "Solicitudes por decidir" });
    const groups = Array.from(table.querySelectorAll("[data-district]"));
    expect(groups).toHaveLength(2);
    expect(within(groups[0] as HTMLElement).getByText("Distrito Norte")).toBeTruthy();
    expect(within(groups[0] as HTMLElement).getByText("Autorizan: tú y Ptr. Ruiz")).toBeTruthy();
  });

  it("saves the chosen view in the URL and in localStorage", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("radio", { name: "Por sección" }));
    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining("vista=seccion"),
      expect.anything(),
    );
    expect(window.localStorage.getItem("sacdia-investiture-requests-view")).toBe("seccion");
  });

  it("restores the saved view when the URL does not say", () => {
    window.localStorage.setItem("sacdia-investiture-requests-view", "seccion");
    renderPage();
    expect(screen.getByRole("radio", { name: "Por sección" })).toHaveAttribute("aria-checked", "true");
  });

  it("opens the request with Enter on the row and moves with j / k", async () => {
    const user = userEvent.setup();
    renderPage();
    const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-request-row]"));
    rows[0].focus();
    await user.keyboard("j");
    expect(document.activeElement).toBe(rows[1]);
    await user.keyboard("k");
    expect(document.activeElement).toBe(rows[0]);
    await user.keyboard("{Enter}");
    expect(mockPush).toHaveBeenCalledWith("/dashboard/investiture-requests/r-over");
  });

  it("the whole row opens the request", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByText("Club Orión"));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/investiture-requests/r-soon");
  });

  it("filters by district and by search", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.selectOptions(screen.getByLabelText("Distrito"), "2");
    expect(screen.queryByText("Club Cedros")).toBeNull();
    expect(screen.getByText("Club Orión")).toBeTruthy();
    await user.type(screen.getByLabelText("Buscar por club, sección o persona"), "zzz");
    expect(screen.getByText("Nadie coincide con el filtro.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Quitar filtros" }));
    expect(screen.getByText("Club Cedros")).toBeTruthy();
  });

  it("the super-admin gets the Campo filter", async () => {
    const user = userEvent.setup();
    renderPage({ viewer: "other", fields: [{ id: 4, name: "Campo Norte" }] });
    await user.selectOptions(screen.getByLabelText("Campo"), "4");
    expect(mockReplace).toHaveBeenCalledWith(
      "/dashboard/investiture-requests?local_field_id=4",
      expect.anything(),
    );
  });

  it("empty: honest sentence and a way to the resolved ones", () => {
    renderPage({ requests: [done] });
    expect(screen.getByText("Nadie espera tu decisión.", { selector: "h3, p, div" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver las resueltas (1)" })).toBeTruthy();
  });

  it("a pastor without district is told who to ask", () => {
    renderPage({ requests: [], viewer: "pastor", loadError: { status: 403, message: "x" } });
    expect(screen.getByText("Aún no tienes un distrito asignado.")).toBeTruthy();
    expect(screen.getByText(/Pídele al director de tu Campo/)).toBeTruthy();
  });

  it("a Field role without a Campo is told it has none", () => {
    renderPage({ requests: [], viewer: "field", loadError: { status: 403, message: "x" } });
    expect(screen.getByText("Tu cuenta no tiene un Campo asignado.")).toBeTruthy();
  });

  it("an admin arriving by link learns who decides and gets the link to the window", () => {
    renderPage({ requests: [], viewer: "other", canViewRequests: false, canReadWindow: true });
    expect(
      screen.getByText("Las investiduras las deciden el Campo y los pastores de distrito. Tú configuras la ventana."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir a Ventana y pastores" })).toBeTruthy();
  });

  it("a load error stays inside the block with a retry", () => {
    renderPage({ requests: [], loadError: { status: 500, message: "Falló" } });
    expect(screen.getByText("No se pudieron cargar las solicitudes.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Reintentar/ })).toBeTruthy();
  });
});
