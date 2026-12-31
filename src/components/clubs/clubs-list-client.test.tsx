import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ClubStep } from "@/lib/api/clubs";
import type {
  ClubListItem,
  ClubListSection,
  ClubsSignalsMeta,
} from "@/lib/clubs/fetch-list";

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, refresh: vi.fn() }),
  usePathname: () => "/dashboard/clubs",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

import { ClubsListClient } from "@/components/clubs/clubs-list-client";

const TYPES = {
  adventurers: "Aventureros",
  pathfinders: "Conquistadores",
  masters: "Guías Mayores",
} as const;

function section(
  id: number,
  type: keyof typeof TYPES,
  signals: Partial<NonNullable<ClubListSection["signals"]>> = {},
  active = true,
): ClubListSection {
  return {
    club_section_id: id,
    active,
    club_types: { name: TYPES[type] },
    signals: {
      members: 20,
      director: { user_id: `u-${id}`, name: "Yolanda Fuentes" },
      next_year_director: { status: "activated", user_id: `u-${id}`, name: "Yolanda Fuentes" },
      to_enroll: 0,
      vacancies: [],
      report: { year: 2026, month: 11, state: "delivered", days_late: null },
      ...signals,
    },
  };
}

function club(
  id: number,
  name: string,
  step: ClubStep,
  sections: ClubListSection[],
  over: Partial<ClubListItem> = {},
): ClubListItem {
  const lead = sections[0];
  return {
    club_id: id,
    name,
    active: true,
    district: { name: "Río Bajo" },
    church: { name: `Iglesia ${name}` },
    club_sections: sections,
    signals: {
      step,
      step_section:
        step === "ready"
          ? null
          : { club_section_id: lead.club_section_id ?? 0, club_type_name: lead.club_types?.name ?? "" },
      more: 0,
      members: 40,
    },
    ...over,
  };
}

const brisas = club(1, "Club Brisas", "no_director", [
  section(10, "pathfinders", { director: null }),
]);
const orion = club(2, "Club Orión", "to_enroll", [
  section(20, "adventurers"),
  section(21, "pathfinders", { to_enroll: 4 }),
  section(22, "masters", { to_enroll: 2 }),
]);
orion.signals = {
  step: "to_enroll",
  step_section: { club_section_id: 21, club_type_name: "Conquistadores" },
  more: 1,
  members: 70,
};
const halcones = club(3, "Club Halcones", "ready", [section(30, "pathfinders")]);

const SIGNALS: ClubsSignalsMeta = {
  counts: {
    all: 14,
    needs_action: 11,
    no_director: 1,
    no_director_next_year: 5,
    to_enroll: 8,
    vacancies: 0,
    late_report: 4,
  },
  currentYear: { id: 1, label: "2026" },
  nextYear: { id: 2, label: "2027" },
  reportMonth: { year: 2026, month: 11 },
  finding: { sectionsNoDirectorNextYear: 5, toEnrollPeople: 41 },
  totals: { clubs: 14, sections: 32, members: 645 },
  localFields: [],
  sectionsScope: "all",
  reportsVisible: true,
  districts: [
    { label: "Centro", value: 1 },
    { label: "Río Bajo", value: 2 },
  ],
};

type Props = React.ComponentProps<typeof ClubsListClient>;

function renderList(extra: Partial<Props> = {}) {
  const items = extra.items ?? [brisas, orion, halcones];
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <TooltipProvider>
        <ClubsListClient
          items={items}
          meta={{ page: 1, limit: 20, total: items.length, totalPages: 1 }}
          signals={SIGNALS}
          signal="all"
          canEdit={false}
          fieldName="Campo Valle Alto"
          create="enabled"
          bulkImport="enabled"
          {...extra}
        />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  nav.push.mockClear();
});
afterEach(() => cleanup());

describe("tabs", () => {
  it("shows the seven tabs with their counts and the years from the API", () => {
    renderList();

    const labels = screen.getAllByRole("tab").map((tab) => tab.textContent);
    expect(labels).toEqual([
      "Todos14",
      "Necesitan algo11",
      "Sin director1",
      "Sin director para 20275",
      "Por inscribir8",
      "Cargos vacantes0",
      "Sin informe4",
    ]);
  });

  it("keeps a zero tab visible, muted and clickable", async () => {
    const user = userEvent.setup();
    renderList();

    const zero = screen.getByRole("tab", { name: /Cargos vacantes/ });
    expect(within(zero).getByText("0")).toHaveClass("text-muted-foreground");
    await user.click(zero);

    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(nav.replace.mock.calls[0][0]).toBe("/dashboard/clubs?signal=vacancies");
  });

  it("puts the tab in the URL, drops the page and clears it for «Todos»", async () => {
    const user = userEvent.setup();
    nav.search = "signal=to_enroll&page=3&search=Ori";
    renderList({ signal: "to_enroll" });

    expect(screen.getByRole("tab", { name: /Por inscribir/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Todos/ })).toHaveAttribute("aria-selected", "false");

    await user.click(screen.getByRole("tab", { name: /Sin informe/ }));
    expect(nav.replace.mock.calls[0][0]).toBe("/dashboard/clubs?signal=late_report&search=Ori");

    await user.click(screen.getByRole("tab", { name: /Todos/ }));
    expect(nav.replace.mock.calls[1][0]).toBe("/dashboard/clubs?search=Ori");
  });

  it("hides «Sin director para {año}» when the API has no next year", () => {
    renderList({ signals: { ...SIGNALS, nextYear: null } });

    expect(screen.queryByRole("tab", { name: /Sin director para/ })).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(6);
  });

  it("hides «Sin informe» when the viewer cannot see reports, and falls back to «Todos»", () => {
    renderList({ signals: { ...SIGNALS, reportsVisible: false, reportMonth: null }, signal: "late_report" });

    expect(screen.queryByRole("tab", { name: /Sin informe/ })).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(6);
    expect(screen.getByRole("tab", { name: /Todos/ })).toHaveAttribute("aria-selected", "true");
  });

  it("keeps «Sin informe» with its count when reports are visible but no month has started", () => {
    renderList({
      signals: {
        ...SIGNALS,
        reportMonth: null,
        counts: { ...SIGNALS.counts, late_report: 0 },
      },
      items: [],
      signal: "late_report",
    });

    expect(screen.getByRole("tab", { name: /Sin informe/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Sin informe/ })).toHaveTextContent("0");
    expect(screen.getByText("Ningún club sin informe.")).toBeInTheDocument();
  });

  it("scrolls the tab row sideways and keeps every tab at least 40 px tall", () => {
    renderList();

    expect(screen.getByRole("tablist")).toHaveClass("overflow-x-auto");
    for (const tab of screen.getAllByRole("tab")) {
      expect(tab).toHaveClass("min-h-10", "whitespace-nowrap");
    }
  });
});

describe("header", () => {
  it("says the finding and the place from the API", () => {
    renderList();

    expect(screen.getByRole("heading", { level: 1, name: "Clubes" })).toBeInTheDocument();
    expect(
      screen.getByText("5 secciones sin director para 2027 · 41 miembros por inscribir"),
    ).toBeInTheDocument();
    expect(screen.getByText("Campo Valle Alto")).toBeInTheDocument();
    // Once in the place line and once as the count of the card.
    expect(screen.getAllByText("14 clubes activos")).toHaveLength(2);
    expect(screen.getByText("32 secciones activas")).toBeInTheDocument();
    expect(screen.getByText("645 miembros")).toBeInTheDocument();
  });

  it("says nothing when the API has nothing to say", () => {
    renderList({
      signals: { ...SIGNALS, finding: { sectionsNoDirectorNextYear: 0, toEnrollPeople: 0 } },
    });

    expect(screen.queryByText(/por inscribir$/)).toBeNull();
    expect(screen.queryByText(/sin director para 2027 ·/)).toBeNull();
  });
});

describe("rows and groups", () => {
  it("groups «Todos» into «Necesitan algo» and «Listos», and folds the ready ones", async () => {
    const user = userEvent.setup();
    renderList();

    expect(screen.getByText("Necesitan algo", { selector: "td" })).toHaveTextContent("Necesitan algo 2");
    expect(screen.getByText(/^Listos/)).toHaveTextContent("Listos 1");
    expect(screen.getByText("Club Brisas")).toBeInTheDocument();
    expect(screen.queryByText("Club Halcones")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(screen.getByText("Club Halcones")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows no groups on another tab and the chip of that tab's step", () => {
    renderList({ items: [orion], signal: "to_enroll" });

    expect(screen.queryByText(/^Necesitan algo/, { selector: "td" })).toBeNull();
    expect(screen.queryByText(/^Listos/)).toBeNull();
    // The current year, from the API, and the section with most people to enroll.
    expect(screen.getByText("Conquistadores con 4 por inscribir en 2026")).toBeInTheDocument();
    // A filtered tab shows only its own step.
    expect(screen.queryByText("y 1 más")).toBeNull();
  });

  it("keeps «y N más» on «Todos» and «Necesitan algo»", () => {
    for (const signal of ["all", "needs_action"] as const) {
      renderList({ items: [orion], signal });
      expect(screen.getByText("y 1 más")).toBeInTheDocument();
      cleanup();
    }
  });

  it("shows the club's worst step with «Todos»", () => {
    renderList();

    expect(screen.getByText("Conquistadores sin director")).toBeInTheDocument();
    expect(screen.getByText("Conquistadores con 4 por inscribir en 2026")).toBeInTheDocument();
  });

  it("names the step of a tab with its own wording", () => {
    const late = club(4, "Club Faro", "late_report", [
      section(40, "masters", {
        report: { year: 2026, month: 11, state: "late", days_late: 9 },
      }),
    ]);
    renderList({ items: [late], signal: "late_report" });

    expect(screen.getByText("Guías Mayores sin informe de noviembre · 9 días")).toBeInTheDocument();
  });

  it("keeps logo slots in a fixed order with the section name on each", () => {
    renderList({ items: [brisas] });

    // Brisas only has Conquistadores: the other two slots stay empty.
    const row = screen.getByTestId("club-row-1");
    const slots = row.querySelectorAll("[data-section-slot]");
    expect([...slots].map((slot) => slot.getAttribute("data-section-slot"))).toEqual([
      "adventurers",
      "pathfinders",
      "master_guides",
    ]);
    expect(slots[0]).toHaveAttribute("data-empty", "true");
    expect(slots[1]).not.toHaveAttribute("data-empty");
  });

  it("dims an inactive section", () => {
    const withOff = club(5, "Club Faro", "ready", [
      section(50, "pathfinders"),
      section(51, "masters", {}, false),
    ]);
    renderList({ items: [withOff], signal: "needs_action" });

    const row = screen.getByTestId("club-row-5");
    expect(row.querySelector('[data-section-slot="master_guides"]')).toHaveAttribute("data-active", "false");
    expect(row.querySelector('[data-section-slot="pathfinders"]')).toHaveAttribute("data-active", "true");
  });

  it("shows the members as «N miembros» on narrow screens", () => {
    renderList({ items: [brisas] });

    const row = screen.getByTestId("club-row-1");
    expect(within(row).getByText("miembros")).toHaveClass("sm:hidden");
  });

  it("marks an inactive club and a club without active sections, never «Todo listo»", () => {
    const off = club(6, "Club Águilas", "ready", [section(60, "pathfinders")], { active: false });
    const empty = club(7, "Club Vacío", "ready", [section(70, "pathfinders", {}, false)]);
    renderList({ items: [off, empty], signal: "needs_action" });

    expect(screen.getByText("Club inactivo")).toBeInTheDocument();
    expect(screen.getByText("Sin secciones activas")).toBeInTheDocument();
    expect(screen.queryByText("Todo listo")).toBeNull();
  });

  it("never shows raw ids when the API sent no names", () => {
    const bare = club(
      8,
      "Club Sin Datos",
      "no_director",
      [{ ...section(80, "pathfinders", { director: null }), club_types: null }],
      { district: null, church: null, district_id: 9911, church_id: 7722, local_field_id: 5533 },
    );
    const { container } = renderList({ items: [bare] });

    const text = container.textContent ?? "";
    for (const id of ["9911", "7722", "5533"]) expect(text).not.toContain(id);
    expect(screen.getByText("Sección sin director")).toBeInTheDocument();
  });
});

describe("states", () => {
  it("shows an API failure inside the card with «Reintentar» and never as ready or empty", () => {
    renderList({
      items: [],
      signals: null,
      loadError: { kind: "error" },
    });

    expect(screen.getByText("No pudimos cargar los clubes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText(/^Listos/)).toBeNull();
    expect(screen.queryByText("Todo listo")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByText("Ningún club coincide.")).toBeNull();
    // The header and the filters stay.
    expect(screen.getByRole("heading", { level: 1, name: "Clubes" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar club" })).toBeInTheDocument();
  });

  it("treats an answer without signals as an error, not as «Listos»", () => {
    const plain: ClubListItem = { club_id: 9, name: "Club Plano", active: true };
    renderList({ items: [plain], signals: SIGNALS });

    expect(screen.getByText("No pudimos cargar los clubes")).toBeInTheDocument();
    expect(screen.queryByText("Club Plano")).toBeNull();
    expect(screen.queryByText(/^Listos/)).toBeNull();
  });

  it("says honestly that no club has the pending of a tab", async () => {
    const user = userEvent.setup();
    nav.search = "signal=late_report";
    renderList({
      items: [],
      signal: "late_report",
      signals: { ...SIGNALS, counts: { ...SIGNALS.counts, late_report: 0 } },
    });

    expect(screen.getByText("Ningún club sin informe de noviembre.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ver todos" }));
    expect(nav.replace.mock.calls[0][0]).toBe("/dashboard/clubs");
  });

  it("says there are no clubs in the scope", () => {
    renderList({
      items: [],
      signals: { ...SIGNALS, counts: { ...SIGNALS.counts, all: 0 }, finding: null, totals: { clubs: 0, sections: 0, members: 0 } },
    });

    expect(screen.getByText("Sin clubes")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    // «0 clubes activos» is said once, in the header.
    expect(screen.getAllByText("0 clubes activos")).toHaveLength(1);
  });

  it("keeps the search visible while a filter is active, so it can be cleared", () => {
    nav.search = "search=zzz";
    renderList({
      items: [],
      signals: { ...SIGNALS, totals: { clubs: 0, sections: 0, members: 0 } },
    });

    expect(screen.getByRole("searchbox", { name: "Buscar club" })).toBeInTheDocument();
    expect(screen.getByText("Ningún club coincide.")).toBeInTheDocument();
  });
});

describe("«Crear club» gating", () => {
  it("lets the administration create and import", async () => {
    const user = userEvent.setup();
    renderList({ create: "enabled", bulkImport: "enabled" });

    expect(screen.getByRole("link", { name: "Crear club" })).toHaveAttribute("href", "/dashboard/clubs/new");
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(await screen.findByRole("menuitem", { name: "Importar clubes" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/import",
    );
  });

  it("shows the local field both disabled, with the visible reason", async () => {
    const user = userEvent.setup();
    renderList({ create: "locked", bulkImport: "locked" });

    expect(screen.getByRole("button", { name: "Crear club" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Crear club" })).toBeNull();
    expect(screen.getByText("Lo hace la administración")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(await screen.findByRole("menuitem", { name: /Importar clubes/ })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("hides the buttons from read-only roles and says it once", () => {
    renderList({ create: "hidden", bulkImport: "hidden", readOnly: "union" });

    expect(screen.queryByText("Crear club")).toBeNull();
    expect(screen.queryByRole("button", { name: "Más acciones" })).toBeNull();
    expect(screen.getByText("Solo lectura: ves los clubes de tu unión.")).toBeInTheDocument();
  });
});

describe("club sheet", () => {
  async function openFirst(user: ReturnType<typeof userEvent.setup>, extra: Partial<Props> = {}) {
    renderList(extra);
    await user.click(screen.getByRole("button", { name: "Club Brisas" }));
    return await screen.findByRole("dialog");
  }

  it("opens from the row with the sections, their chips and the lines of each", async () => {
    const user = userEvent.setup();
    const dialog = await openFirst(user);

    expect(within(dialog).getByText("Club Brisas")).toBeInTheDocument();
    expect(within(dialog).getByText("Río Bajo · Iglesia Club Brisas")).toBeInTheDocument();
    expect(within(dialog).getByText("1 de 2")).toBeInTheDocument();
    const card = within(dialog).getByTestId("club-sheet-section");
    expect(within(card).getByText("20 miembros")).toBeInTheDocument();
    expect(within(card).getByText("Sin director")).toBeInTheDocument();
    expect(within(card).getByText("Vacante")).toBeInTheDocument();
    expect(within(card).getByText("Nadie")).toBeInTheDocument();
    expect(within(card).getByText("Informe de noviembre")).toBeInTheDocument();
    expect(within(card).getByText("Enviado")).toBeInTheDocument();
  });

  it("links the direct action to the section that needs it, and «Abrir club» to the club", async () => {
    const user = userEvent.setup();
    const dialog = await openFirst(user);

    expect(within(dialog).getByRole("link", { name: "Asignar director" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/1?tab=sections&section=10",
    );
    expect(within(dialog).getByRole("link", { name: "Abrir club" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/1",
    );
  });

  it("walks the rows of the page with j and k, and closes with Escape", async () => {
    const user = userEvent.setup();
    await openFirst(user);

    await user.keyboard("j");
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Club Orión")).toBeInTheDocument();
    expect(within(dialog).getByText("2 de 2")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Club siguiente (j)" })).toBeDisabled();
    expect(within(dialog).getAllByTestId("club-sheet-section")).toHaveLength(3);

    await user.keyboard("k");
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Club Brisas")).toBeInTheDocument();
    expect(within(dialog).getByText("1 de 2")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("moves with the footer buttons too", async () => {
    const user = userEvent.setup();
    const dialog = await openFirst(user);

    await user.click(within(dialog).getByRole("button", { name: "Club siguiente (j)" }));
    expect(within(await screen.findByRole("dialog")).getByText("Club Orión")).toBeInTheDocument();
  });

  it("ignores j and k while typing in a field", async () => {
    const user = userEvent.setup();
    await openFirst(user);
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();

    fireEvent.keyDown(input, { key: "j" });

    expect(within(screen.getByRole("dialog")).getByText("1 de 2")).toBeInTheDocument();
    input.remove();
  });

  it("offers no direct action to a read-only role", async () => {
    const user = userEvent.setup();
    const dialog = await openFirst(user, { readOnly: "union", create: "hidden", bulkImport: "hidden" });

    expect(within(dialog).queryByRole("link", { name: "Asignar director" })).toBeNull();
    expect(within(dialog).getByRole("link", { name: "Abrir club" })).toBeInTheDocument();
  });

  it("walks the ready clubs only once they are shown", async () => {
    const user = userEvent.setup();
    renderList();
    await user.click(screen.getByRole("button", { name: "Mostrar" }));
    await user.click(screen.getByRole("button", { name: "Club Brisas" }));

    expect(within(await screen.findByRole("dialog")).getByText("1 de 3")).toBeInTheDocument();
  });
});

describe("report line of the sheet", () => {
  const cases = [
    ["delivered", null, "Enviado"],
    ["empty", null, "Entregado sin datos del club"],
    ["capture", null, "En captura"],
    ["closed_undelivered", null, "Cerrado sin entregar"],
    ["late", 9, "Sin enviar, 9 días"],
  ] as const;

  it.each(cases)("says %s in its own words", async (state, days, text) => {
    const user = userEvent.setup();
    const one = club(11, "Club Estella", "ready", [
      section(110, "pathfinders", { report: { year: 2026, month: 11, state, days_late: days } }),
    ]);
    renderList({ items: [one], signal: "needs_action" });
    await user.click(screen.getByRole("button", { name: "Club Estella" }));

    const card = within(await screen.findByRole("dialog")).getByTestId("club-sheet-section");
    expect(within(card).getByText(text)).toBeInTheDocument();
    if (state !== "late") expect(within(card).queryByText(/Sin enviar/)).toBeNull();
  });
});

describe("field select", () => {
  const field = (value: number) => ({ label: `Campo ${value}`, value });

  it.each([[0], [1]])("is hidden with %i field(s) in scope", (count) => {
    renderList({
      signals: { ...SIGNALS, localFields: Array.from({ length: count }, (_, i) => field(i + 1)) },
    });

    expect(screen.queryByRole("combobox", { name: "Campo" })).toBeNull();
  });

  it("is shown with two or more fields", () => {
    renderList({ signals: { ...SIGNALS, localFields: [field(1), field(2)] } });

    expect(screen.getByRole("combobox", { name: "Campo" })).toBeInTheDocument();
  });

  it("renders a coordinator payload with only the covered sections, without the error state", () => {
    const covered = club(12, "Club Parcial", "to_enroll", [section(120, "pathfinders", { to_enroll: 3 })], {
      sections_scope: "covered",
    });
    renderList({ items: [covered], readOnly: "coordinator", create: "hidden", bulkImport: "hidden" });

    expect(screen.getByText("Club Parcial")).toBeInTheDocument();
    expect(screen.queryByText("No pudimos cargar los clubes")).toBeNull();
  });
});

describe("sheet without a report month", () => {
  it("hides the report row instead of showing a dash", async () => {
    const user = userEvent.setup();
    renderList({ signals: { ...SIGNALS, reportMonth: null } });
    await user.click(screen.getByRole("button", { name: "Club Brisas" }));

    const card = within(await screen.findByRole("dialog")).getByTestId("club-sheet-section");
    expect(within(card).queryByText(/^Informe de/)).toBeNull();
    expect(within(card).queryByText("—")).toBeNull();
    expect(within(card).getByText("Director")).toBeInTheDocument();
  });
});

describe("coordinator with no clubs", () => {
  it("still sees the read-only note and the empty message", () => {
    renderList({
      items: [],
      readOnly: "coordinator",
      create: "hidden",
      bulkImport: "hidden",
      signals: {
        ...SIGNALS,
        sectionsScope: "covered",
        counts: { ...SIGNALS.counts, all: 0 },
        totals: { clubs: 0, sections: 0, members: 0 },
        finding: null,
      },
    });

    expect(screen.getByText("Solo lectura: ves las secciones que coordinas.")).toBeInTheDocument();
    expect(screen.getByText("Todavía no tienes secciones asignadas para coordinar.")).toBeInTheDocument();
    expect(screen.queryByText("No pudimos cargar los clubes")).toBeNull();
  });
});

describe("coordinator with a field filter and no match", () => {
  it("does not say «sin secciones asignadas»: a filter explains the empty list", () => {
    nav.search = "localFieldId=3";
    renderList({
      items: [],
      readOnly: "coordinator",
      create: "hidden",
      bulkImport: "hidden",
      signals: {
        ...SIGNALS,
        sectionsScope: "covered",
        counts: { ...SIGNALS.counts, all: 0 },
        totals: { clubs: 0, sections: 0, members: 0 },
        finding: null,
      },
    });

    expect(screen.queryByText("Todavía no tienes secciones asignadas para coordinar.")).toBeNull();
    expect(screen.queryByText(/de este campo en tu coordinación/)).toBeNull();
  });
});

describe("filters outside the scope", () => {
  it("takes them out of the URL when the server ignored them", () => {
    nav.search = "localFieldId=5&districtId=9&search=Ori&page=2";
    renderList({ staleFilters: true });

    expect(nav.replace).toHaveBeenCalledTimes(1);
    expect(nav.replace.mock.calls[0][0]).toBe("/dashboard/clubs?search=Ori");
  });

  it("leaves the URL alone otherwise", () => {
    nav.search = "localFieldId=5";
    renderList();

    expect(nav.replace).not.toHaveBeenCalled();
  });
});

describe("row actions", () => {
  it("keeps the «⋯» menu for those who can edit", () => {
    renderList({ canEdit: true, items: [brisas] });

    expect(screen.getByRole("button", { name: /Acciones de Club Brisas/ })).toBeInTheDocument();
  });

  it("shows none when the actor cannot edit", () => {
    renderList({ canEdit: false, items: [brisas] });

    expect(screen.queryByRole("button", { name: /Acciones de/ })).toBeNull();
  });
});
