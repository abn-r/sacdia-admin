import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import type {
  InvestitureRequest,
  InvestitureRequestPerson,
  InvestitureResolution,
} from "@/lib/api/investiture-requests";

const mockResolve = vi.hoisted(() => vi.fn());
const mockList = vi.hoisted(() => vi.fn());
const mockRefresh = vi.hoisted(() => vi.fn());
const mockPush = vi.hoisted(() => vi.fn());
const toastMock = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: mockPush }),
}));

vi.mock("sonner", () => ({ toast: toastMock }));

vi.mock("@/lib/api/investiture-requests", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/investiture-requests")>();
  return {
    ...original,
    resolveInvestitureRequest: (...args: unknown[]) => mockResolve(...args),
    listInvestitureRequestsFromClient: (...args: unknown[]) => mockList(...args),
  };
});

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

import { RequestDetailClientPage } from "./request-detail-client-page";
import { saveOrder } from "./request-order";

const NOW = "2026-12-15T18:00:00.000Z";

function person(overrides: Partial<InvestitureRequestPerson>): InvestitureRequestPerson {
  return {
    person_id: "p0",
    user_id: "u0",
    user_name: "Persona",
    class_id: 1,
    class_name: "Amigo",
    section_name: "Conquistadores",
    enrollment_id: 100,
    investiture_date: "2026-12-19",
    status: "PENDING",
    can_authorize: true,
    authorization_comment: null,
    rejection_reason: null,
    system_reason: null,
    resolution_code: null,
    resolved_by_id: null,
    resolved_by_name: null,
    date_changed_by_id: null,
    date_changed_at: null,
    ...overrides,
  };
}

const HUMAN_REASON = "MOTIVO-HUMANO-SECRETO";

const baseRequest: InvestitureRequest = {
  request_id: "req-1",
  club_section_id: 3,
  ecclesiastical_year_id: 7,
  club_name: "Club Cedros",
  section_name: "Conquistadores",
  district_name: "Distrito Sur",
  created_at: "2026-12-08T15:00:00.000Z",
  created_by: { user_id: "dir", name: "Ana Pérez", club_role: "director" },
  local_field_name: "Norte",
  authorizers: { field: true, pastors: [{ user_id: "pas", name: "Ptr. Ruiz" }] },
  window: { start_date: "2026-12-01", end_date: "2026-12-20", state: "open" },
  people: [
    person({ person_id: "p1", user_name: "Sofía Mendoza", class_name: "Compañero" }),
    person({ person_id: "p2", user_name: "Diego Ramírez", class_name: "Compañero" }),
    person({ person_id: "p3", user_name: "Camila Rojas", class_name: "Explorador" }),
    person({
      person_id: "p5",
      user_name: "Emiliano Torres",
      status: "REJECTED_BY_SYSTEM",
      can_authorize: false,
      resolved_by_kind: "system",
      resolved_at: "2026-12-10T12:00:00.000Z",
    }),
    person({
      person_id: "p6",
      user_name: "Valeria Cruz",
      status: "INVESTED",
      can_authorize: false,
      resolved_by_name: "Mateo Herrera",
      resolved_by_id: "me",
      resolved_at: "2026-12-11T12:00:00.000Z",
      authorization_comment: "Felicidades",
    }),
    person({
      person_id: "p7",
      user_name: "Lucía Paz",
      status: "REJECTED_BY_PERSON",
      can_authorize: false,
      rejection_reason: HUMAN_REASON,
      resolved_by_name: "Mateo Herrera",
      resolved_by_id: "other",
    }),
  ],
};

function resolution(partial: Partial<InvestitureResolution>): InvestitureResolution {
  return {
    request_id: "req-1",
    invested: [],
    rejected_by_person: [],
    rejected_by_system: [],
    retired: [],
    blocked: [],
    already_resolved: [],
    ...partial,
  };
}

function renderPage(
  request: InvestitureRequest = baseRequest,
  props: Partial<React.ComponentProps<typeof RequestDetailClientPage>> = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <RequestDetailClientPage
        request={request}
        nowIso={NOW}
        viewer="field"
        viewerId="me"
        viewerName="Mateo Herrera"
        canReadWindow
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

function groupOf(name: string) {
  return screen.getByRole("group", { name: `Decisión para ${name}` });
}

describe("RequestDetailClientPage", () => {
  beforeEach(() => {
    mockResolve.mockReset();
    mockList.mockReset().mockResolvedValue([]);
    mockRefresh.mockReset();
    mockPush.mockReset();
    toastMock.mockReset();
    toastMock.success.mockReset();
    window.sessionStorage.clear();
  });
  afterEach(() => cleanup());

  it("the header says who presented, when, what is urgent and shows the classes in order", () => {
    renderPage();
    const header = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Club Cedros · Conquistadores");
    expect(header.textContent).toContain("Distrito Sur · Presentó Ana Pérez (director) el mar 8 dic, hace 7 días · 6 personas");
    expect(header.textContent).toContain("3 personas esperan tu decisión");
    expect(header.textContent).toContain("la primera investidura es sáb 19 dic");
    expect(header.textContent).toContain("la ventana cierra en 5 días");
    // No window chip and no «Resuelta» chip while people are waiting.
    expect(screen.queryByText("Ventana abierta hasta el 20 dic")).toBeNull();
    expect(within(header).queryByText("Resuelta")).toBeNull();
    const classes = within(header).getByRole("list", { name: "Clases en esta solicitud" });
    const items = within(classes).getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["Amigo3 resueltas", "Compañero2 por decidir", "Explorador1 por decidir"]);
  });

  it("a request nobody waits on shows the «Resuelta» chip and the result as its sentence", () => {
    renderPage({
      ...baseRequest,
      window: { start_date: "2026-12-01", end_date: "2026-12-20", state: "open" },
      people: baseRequest.people
        .filter((p) => p.status !== "PENDING")
        .map((p) => ({ ...p, can_authorize: false })),
    });
    const header = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(header).getByText("Resuelta")).toBeTruthy();
    expect(header.textContent).toContain("Resuelta: 1 investido · 1 rechazado · 1 ya no cumple.");
    expect(screen.queryByText("Ventana de decisión")).toBeNull();
    expect(screen.queryByText("Lo que llega al confirmar")).toBeNull();
  });

  it("says in red that the investiture already passed and the window closed", () => {
    renderPage({
      ...baseRequest,
      window: { start_date: "2026-12-01", end_date: "2026-12-14", state: "closed" },
      people: baseRequest.people.map((p) => ({ ...p, investiture_date: "2026-12-12" })),
    });
    const header = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(header).getByText("la investidura del sáb 12 dic ya pasó").className).toContain("text-destructive");
    expect(within(header).getByText("la ventana cerró el 14 dic").className).toContain("text-destructive");
  });

  it("«Por decidir» says the shared date once and its rows show only the class", () => {
    renderPage();
    const card = screen.getByRole("heading", { name: /Por decidir/ }).closest("section")!;
    expect(card.textContent).toContain("Investidura sáb 19 dic · en 4 días");
    const list = within(card).getByRole("list", { name: "Personas por decidir" });
    expect(list.textContent).not.toContain("Investidura");
    expect(within(list).getByText("Explorador")).toBeTruthy();
  });

  it("when the dates differ the card counts them and each row keeps its own", () => {
    renderPage({
      ...baseRequest,
      people: baseRequest.people.map((p) =>
        p.person_id === "p3" ? { ...p, investiture_date: "2026-12-26" } : p,
      ),
    });
    const card = screen.getByRole("heading", { name: /Por decidir/ }).closest("section")!;
    expect(card.textContent).toContain("2 fechas de investidura");
    expect(within(card).getByText("Explorador · Investidura sáb 26 dic")).toBeTruthy();
    expect(within(card).getAllByText("Compañero · Investidura sáb 19 dic")).toHaveLength(2);
  });

  it("lists pending people with Investir / Rechazar and the resolved ones apart", () => {
    renderPage();
    const pendingHeading = screen.getByRole("heading", { name: /Por decidir/ });
    expect(pendingHeading.textContent).toContain("3");
    expect(screen.getByRole("heading", { name: /Ya resueltas/ }).textContent).toContain("3");
    expect(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" })).toBeTruthy();
    const resolved = screen.getByRole("list", { name: "Personas ya resueltas" });
    expect(within(resolved).getByText("Ya no cumple")).toBeTruthy();
    expect(within(resolved).getByText("Lo marcó el sistema el jue 10 dic")).toBeTruthy();
    expect(within(resolved).getByText("Lo decidiste tú el vie 11 dic")).toBeTruthy();
    expect(within(resolved).getByText("Lo decidió Mateo Herrera")).toBeTruthy();
    expect(within(resolved).getByText(/«Felicidades»/)).toBeTruthy();
    expect(within(resolved).getByText(new RegExp(HUMAN_REASON))).toBeTruthy();
    expect(within(resolved).getByText("Lo marcó el sistema al revisar sus requisitos.")).toBeTruthy();
  });

  it("«Ya resueltas» states what all of them share and leaves it out of the rows", () => {
    const decided = {
      status: "INVESTED" as const,
      can_authorize: false,
      resolved_by_id: "pas",
      resolved_by_name: "Ptr. Ruiz",
      resolved_at: "2026-12-10T12:00:00.000Z",
      investiture_date: "2026-12-14",
    };
    renderPage({
      ...baseRequest,
      people: [
        ...baseRequest.people.filter((p) => p.status === "PENDING"),
        person({ ...decided, person_id: "r1", user_name: "Ana Paz", class_name: "Amigo" }),
        person({ ...decided, person_id: "r2", user_name: "Beto Luna", class_name: "Guía" }),
      ],
    });
    const card = screen.getByRole("heading", { name: /Ya resueltas/ }).closest("section")!;
    expect(card.textContent).toContain("Investidura lun 14 dic · Las decidió Ptr. Ruiz el jue 10 dic");
    const list = within(card).getByRole("list", { name: "Personas ya resueltas" });
    expect(list.textContent).not.toContain("Investidura");
    expect(list.textContent).not.toContain("Ptr. Ruiz");
  });

  it("the rail shows who decides as people: the Field, the pastors and the note", () => {
    renderPage();
    const who = screen.getByRole("heading", { name: "Quién decide" }).closest("section")!;
    expect(who.textContent).toContain("Tú · Mateo Herrera");
    expect(who.textContent).toContain("Campo Norte");
    expect(who.textContent).toContain("Ptr. Ruiz");
    expect(who.textContent).toContain("Pastor del distrito Distrito Sur");
    expect(who.textContent).toContain("Basta una decisión por persona: la primera que se confirma resuelve.");
    expect(within(who).getByRole("link", { name: "Ventana y pastores" })).toHaveAttribute(
      "href",
      "/dashboard/configuration/investiture",
    );
  });

  it("a pastor sees «Tú» on their own row and the Field as someone else", () => {
    renderPage(baseRequest, { viewer: "pastor", viewerId: "pas", viewerName: "Ptr. Ruiz" });
    const who = screen.getByRole("heading", { name: "Quién decide" }).closest("section")!;
    expect(who.textContent).toContain("Tú · Ptr. Ruiz");
    expect(who.textContent).toContain("Director o asistente del Campo");
    expect(who.textContent).not.toContain("Tú · Mateo Herrera");
  });

  it("without pastors only the Field decides, and the note says so", () => {
    renderPage({ ...baseRequest, authorizers: { field: true, pastors: [] } });
    const who = screen.getByRole("heading", { name: "Quién decide" }).closest("section")!;
    expect(who.textContent).toContain("El distrito Distrito Sur no tiene pastor: decide solo el Campo.");
  });

  it("the window card shows the true ratio, its ends and what happens after", () => {
    renderPage();
    const card = screen.getByRole("heading", { name: "Ventana de decisión" }).closest("section")!;
    expect(within(card).getByText("Cierra en 5 días")).toBeTruthy();
    const meter = within(card).getByRole("img", { name: "Han pasado 14 de 19 días de la ventana" });
    expect((meter.firstElementChild as HTMLElement).style.width).toBe("74%");
    expect(card.textContent).toContain("mar 1 dic");
    expect(card.textContent).toContain("dom 20 dic");
    expect(card.textContent).toContain(
      "Han pasado 14 de 19 días. Después del 20 dic nadie puede decidir hasta que el Campo la amplíe.",
    );
  });

  it("the preview is empty until something is marked, then mirrors the notices that go out", async () => {
    const user = userEvent.setup();
    renderPage();
    const card = screen.getByRole("heading", { name: "Lo que llega al confirmar" }).closest("section")!;
    expect(card.querySelector('[aria-live="polite"]')).toBeTruthy();
    expect(card.textContent).toContain("Marca a alguien y aquí verás los avisos que salen al confirmar");

    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    expect(card.textContent).toContain("A Sofía");
    expect(card.textContent).toContain(
      "El camino rindió fruto. Ya estás investido, y esta noticia es para celebrarla.",
    );
    expect(card.textContent).toContain("A la directiva del club");
    expect(card.textContent).toContain(
      "Llegó una buena noticia: la investidura fue autorizada. Celebramos con estas personas: Sofía Mendoza. Autorizó: Mateo Herrera.",
    );

    await user.click(screen.getByRole("button", { name: "Agregar comentario" }));
    await user.type(screen.getByLabelText("Comentario para Sofía Mendoza (opcional)"), "Bien hecho");
    expect(card.textContent).toContain("Comentario de Mateo Herrera: «Bien hecho»");
    expect(card.textContent).toContain("Comentario: Sofía Mendoza: «Bien hecho».");

    await user.click(within(groupOf("Diego Ramírez")).getByRole("radio", { name: "Rechazar" }));
    await user.type(screen.getByLabelText("Motivo del rechazo de Diego Ramírez (obligatorio)"), "Falta una clase");
    expect(card.textContent).toContain("A Diego");
    expect(card.textContent).toContain("Falta de requisitos para investidura.");
    expect(card.textContent).toContain("La investidura no fue autorizada. Diego Ramírez. Decidió: Mateo Herrera.");
    expect(card.textContent).toContain("El motivo del rechazo no va en el aviso");
    // The reason itself never goes in a notice.
    expect(card.textContent).not.toContain("Falta una clase");
  });

  it("the preview and the window card disappear when nobody can decide", () => {
    renderPage({
      ...baseRequest,
      window: { start_date: "2026-12-01", end_date: "2026-12-14", state: "closed" },
      people: baseRequest.people.map((p) => ({ ...p, can_authorize: false, can_decide: false })),
    });
    expect(screen.queryByText("Lo que llega al confirmar")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ventana de decisión" })).toBeTruthy();
    expect(screen.getByText("Cerrada desde el 14 dic")).toBeTruthy();
  });

  it("marks never decide: pressing again clears and «Investir a todas» only marks", async () => {
    const user = userEvent.setup();
    renderPage();
    const invest = within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" });
    await user.click(invest);
    expect(invest).toHaveAttribute("aria-checked", "true");
    await user.click(invest);
    expect(invest).toHaveAttribute("aria-checked", "false");

    expect(screen.getByText(/Marca al menos a una persona para confirmar/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Investir a todas (3)" }));
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirmar decisiones (3)" })).toBeEnabled();
  });

  it("an investiture can carry a comment of up to 500 characters, sent as `comment`", async () => {
    const user = userEvent.setup();
    mockResolve.mockResolvedValue(
      resolution({ invested: [person({ person_id: "p1", user_name: "Sofía Mendoza", status: "INVESTED" })] }),
    );
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(screen.getByRole("button", { name: "Agregar comentario" }));
    const box = screen.getByLabelText("Comentario para Sofía Mendoza (opcional)");
    expect(box).toHaveAttribute("maxlength", "500");
    expect(screen.getByText("Llega a la persona y a la directiva.")).toBeTruthy();
    await user.type(box, "Bien hecho");

    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (1)" }));
    await user.click(screen.getByRole("button", { name: "Confirmar 1 decisión" }));

    await waitFor(() => expect(mockResolve).toHaveBeenCalledTimes(1));
    expect(mockResolve).toHaveBeenCalledWith("req-1", {
      invest: [{ person_id: "p1", comment: "Bien hecho" }],
      reject: [],
    });
  });

  it("a rejection needs a reason of 5 to 500 characters that only the board sees", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(groupOf("Diego Ramírez")).getByRole("radio", { name: "Rechazar" }));
    expect(screen.getByText("Solo lo ve la directiva.")).toBeTruthy();
    expect(screen.getByText("Falta el motivo de 1 rechazo (de 5 a 500 caracteres).")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirmar decisiones (1)" })).toBeDisabled();

    const box = screen.getByLabelText("Motivo del rechazo de Diego Ramírez (obligatorio)");
    expect(box).toHaveAttribute("maxlength", "500");
    await user.type(box, "abcd");
    expect(screen.getByRole("button", { name: "Confirmar decisiones (1)" })).toBeDisabled();
    await user.type(box, "e");
    expect(screen.getByRole("button", { name: "Confirmar decisiones (1)" })).toBeEnabled();
  });

  it("the confirm dialog names who will be invested, rejected or left undecided", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(within(groupOf("Diego Ramírez")).getByRole("radio", { name: "Rechazar" }));
    await user.type(screen.getByLabelText("Motivo del rechazo de Diego Ramírez (obligatorio)"), "Falta una clase");
    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (2)" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("Se investirá (1)");
    expect(dialog.textContent).toContain("Sofía Mendoza");
    expect(dialog.textContent).toContain("Se rechazará (1)");
    expect(dialog.textContent).toContain("Diego Ramírez");
    expect(dialog.textContent).toContain("Quedan sin decidir (1)");
    expect(dialog.textContent).toContain("Camila Rojas");
    expect(dialog.textContent).toContain("No se puede deshacer. La directiva y cada persona reciben aviso.");
  });

  it("after confirming: the banner says when the system could not apply an investiture", async () => {
    const user = userEvent.setup();
    mockResolve.mockResolvedValue(
      resolution({
        rejected_by_system: [person({ person_id: "p1", user_name: "Sofía Mendoza", status: "REJECTED_BY_SYSTEM" })],
      }),
    );
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (1)" }));
    await user.click(screen.getByRole("button", { name: "Confirmar 1 decisión" }));

    const banner = await waitFor(() => {
      const node = document.querySelector('[data-slot="after-banner"]');
      expect(node).toBeTruthy();
      return node as HTMLElement;
    });
    expect(banner.textContent).toContain("1 ya no cumplía los requisitos");
    expect(banner.textContent).not.toContain("investida");
  });

  it("after confirming: a toast and a banner with the way back and the next one, never an automatic jump", async () => {
    const user = userEvent.setup();
    saveOrder(7, [
      { id: "req-0", where: "Club Orión · Aventureros", date: "2026-12-12", open: true },
      { id: "req-1", where: "Club Cedros · Conquistadores", date: "2026-12-19", open: true },
      { id: "req-2", where: "Club Faro · Conquistadores", date: "2026-12-26", open: true },
    ]);
    mockResolve.mockResolvedValue(
      resolution({ invested: [person({ person_id: "p1", user_name: "Sofía Mendoza", status: "INVESTED" })] }),
    );
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (1)" }));
    await user.click(screen.getByRole("button", { name: "Confirmar 1 decisión" }));

    const banner = await waitFor(() => {
      const node = document.querySelector('[data-slot="after-banner"]');
      expect(node).toBeTruthy();
      return node as HTMLElement;
    });
    expect(banner.textContent).toContain("1 investida");
    expect(banner.textContent).toContain("Quedan 2 sin decidir en esta solicitud.");
    expect(within(banner).getByRole("link", { name: "Volver a la bandeja" })).toHaveAttribute(
      "href",
      "/dashboard/investiture-requests",
    );
    expect(within(banner).getByRole("link", { name: "Siguiente por decidir: Club Faro · Conquistadores" })).toHaveAttribute(
      "href",
      "/dashboard/investiture-requests/req-2",
    );
    expect(toastMock.success).toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
    // The person moved to «Ya resueltas».
    expect(screen.getByRole("heading", { name: /Ya resueltas/ }).textContent).toContain("4");
  });

  it("walks previous / next in the order the list showed, with j and k", async () => {
    const user = userEvent.setup();
    saveOrder(7, [
      { id: "req-0", where: "A", date: null, open: true },
      { id: "req-1", where: "B", date: null, open: true },
      { id: "req-2", where: "C", date: null, open: true },
    ]);
    renderPage();
    expect(await screen.findByText("2 de 3")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Solicitud siguiente" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/investiture-requests/req-2");
    await user.keyboard("k");
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/investiture-requests/req-0");
  });

  it("without a saved order (e-mail link) it rebuilds the list order from the API", async () => {
    mockList.mockResolvedValue([
      { ...baseRequest, request_id: "req-9", club_name: "Club Faro" },
      baseRequest,
    ]);
    renderPage();
    expect(await screen.findByText("1 de 2")).toBeTruthy();
    expect(mockList).toHaveBeenCalledWith(7, { includeResolved: true });
  });

  it("a closed window blocks the controls, says why and who to ask", () => {
    renderPage(
      {
        ...baseRequest,
        window: { start_date: "2026-12-01", end_date: "2026-12-14", state: "closed" },
        people: baseRequest.people.map((p) => ({ ...p, can_authorize: false, can_decide: false })),
      },
      { viewer: "pastor" },
    );
    expect(
      screen.getByText("La ventana cerró el lunes 14 dic: ya no se puede decidir. Pídele al Campo que la amplíe."),
    ).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("button", { name: /Confirmar decisiones/ })).toBeNull();
    expect(screen.getByText("la ventana cerró el 14 dic")).toBeTruthy();
  });

  it("the Field can reach the window screen from the closed notice", () => {
    renderPage({
      ...baseRequest,
      window: { start_date: "2026-12-01", end_date: "2026-12-14", state: "closed" },
      people: baseRequest.people.map((p) => ({ ...p, can_decide: false })),
    });
    const links = screen.getAllByRole("link", { name: "Ventana y pastores" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/dashboard/configuration/investiture");
  });

  it("read-only follows `can_decide` (falling back to `can_authorize`), without the old notice", () => {
    renderPage({
      ...baseRequest,
      people: baseRequest.people.map((p) => ({ ...p, can_authorize: true, can_decide: false })),
    });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(/No puedes decidir en esta solicitud/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Confirmar decisiones/ })).toBeNull();
  });

  it("a window that closes while deciding blocks the page with the server's reason", async () => {
    const user = userEvent.setup();
    mockResolve.mockRejectedValue(
      new ApiError("closed", 409, { code: "INVESTITURE_REQUEST_WINDOW_CLOSED" }),
    );
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (1)" }));
    await user.click(screen.getByRole("button", { name: "Confirmar 1 decisión" }));

    expect(await screen.findByText("La ventana del Campo ya está cerrada: ya no se puede decidir.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Confirmar decisiones/ })).toBeNull();
  });

  it("lists what the system did not apply", async () => {
    const user = userEvent.setup();
    mockResolve.mockResolvedValue(
      resolution({
        invested: [person({ person_id: "p1", user_name: "Sofía Mendoza", status: "INVESTED" })],
        already_resolved: [{ person_id: "p2", status: "INVESTED" }],
      }),
    );
    renderPage();
    await user.click(within(groupOf("Sofía Mendoza")).getByRole("radio", { name: "Investir" }));
    await user.click(screen.getByRole("button", { name: "Confirmar decisiones (1)" }));
    await user.click(screen.getByRole("button", { name: "Confirmar 1 decisión" }));

    expect(await screen.findByText("Sin aplicar")).toBeTruthy();
    expect(screen.getByText("Ya había sido resuelto")).toBeTruthy();
  });
});
