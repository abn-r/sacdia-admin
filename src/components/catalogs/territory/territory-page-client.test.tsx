import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../../messages/es.json";
import type { AdminChurch } from "@/lib/catalogs/churches/types";
import type { AdminCountry } from "@/lib/catalogs/countries/types";
import type { AdminDistrict } from "@/lib/catalogs/districts/types";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";
import type { AdminLocalField } from "@/lib/catalogs/local-fields/types";
import type { AdminUnion } from "@/lib/catalogs/unions/types";

// The columns area reports `mocks.width` when observed (0 = not measured).
global.ResizeObserver = class ResizeObserver {
  constructor(private readonly callback: (entries: { contentRect: { width: number } }[]) => void) {}
  observe() {
    if (mocks.width) this.callback([{ contentRect: { width: mocks.width } }]);
  }
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  query: "u=1",
  width: 0,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  deleteUnion: vi.fn(),
  deleteLocalField: vi.fn(),
  deleteDistrict: vi.fn(),
  deleteChurch: vi.fn(),
  reactivateUnion: vi.fn(),
  reactivateLocalField: vi.fn(),
  reactivateDistrict: vi.fn(),
  reactivateChurch: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh, push: vi.fn() }),
  usePathname: () => "/dashboard/catalogs/territory",
  useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock("@/lib/catalogs/unions/actions", () => ({
  createUnionAction: vi.fn(),
  updateUnionAction: vi.fn(),
  deleteUnionAction: mocks.deleteUnion,
  reactivateUnionAction: mocks.reactivateUnion,
}));
vi.mock("@/lib/catalogs/local-fields/actions", () => ({
  createLocalFieldAction: vi.fn(),
  updateLocalFieldAction: vi.fn(),
  deleteLocalFieldAction: mocks.deleteLocalField,
  reactivateLocalFieldAction: mocks.reactivateLocalField,
}));
vi.mock("@/lib/catalogs/districts/actions", () => ({
  createDistrictAction: vi.fn(),
  updateDistrictAction: vi.fn(),
  deleteDistrictAction: mocks.deleteDistrict,
  reactivateDistrictAction: mocks.reactivateDistrict,
}));
vi.mock("@/lib/catalogs/churches/actions", () => ({
  createChurchAction: vi.fn(),
  updateChurchAction: vi.fn(),
  deleteChurchAction: mocks.deleteChurch,
  reactivateChurchAction: mocks.reactivateChurch,
}));

import {
  TerritoryPageClient,
  type TerritoryCapabilities,
} from "@/components/catalogs/territory/territory-page-client";

const stamp = { created_at: null, modified_at: null };

const countries: AdminCountry[] = [
  { country_id: 1, name: "México", abbreviation: "MX", active: true, ...stamp },
];
const divisions: AdminDivision[] = [
  { division_id: 1, name: "División Interamericana", abbreviation: "IAD", active: true, ...stamp } as AdminDivision,
];
const unions: AdminUnion[] = [
  { union_id: 1, name: "Unión Mexicana Interoceánica", abbreviation: "IOMU", active: true, country_id: 1, division_id: 1, active_local_fields_count: 2, ...stamp },
  { union_id: 2, name: "Unión Mexicana del Norte", abbreviation: "UMN", active: true, country_id: 1, division_id: 1, active_local_fields_count: 1, ...stamp },
  { union_id: 3, name: "Unión Antigua", abbreviation: "UAN", active: false, country_id: 1, division_id: 1, active_local_fields_count: 0, ...stamp },
];
const localFields: AdminLocalField[] = [
  { local_field_id: 10, name: "Asociación Centro de Veracruz", abbreviation: "ACV", active: true, union_id: 1, timezone: "America/Mexico_City", active_districts_count: 2, active_clubs_count: 7, ...stamp },
  { local_field_id: 11, name: "Asociación Sur", abbreviation: "ASU", active: true, union_id: 1, timezone: null, active_districts_count: 0, active_clubs_count: 0, ...stamp },
  { local_field_id: 12, name: "Asociación Norte", abbreviation: "ANO", active: true, union_id: 2, timezone: "America/Monterrey", active_districts_count: 1, active_clubs_count: 1, ...stamp },
  { local_field_id: 13, name: "Misión Vieja", abbreviation: "MVI", active: false, union_id: 1, timezone: null, ...stamp },
];
const districts: AdminDistrict[] = [
  { district_id: 100, name: "Distrito Orión", active: true, local_field_id: 10, active_churches_count: 1, active_clubs_count: 3, ...stamp },
  { district_id: 101, name: "Distrito Centro", active: true, local_field_id: 10, active_churches_count: 0, active_clubs_count: 0, ...stamp },
  { district_id: 102, name: "Distrito Cerrado", active: false, local_field_id: 10, ...stamp },
  { district_id: 103, name: "Distrito Monterrey", active: true, local_field_id: 12, ...stamp },
];
const churches: AdminChurch[] = [
  { church_id: 1000, name: "Iglesia Central", active: true, district_id: 100, translations: [], active_clubs_count: 2, ...stamp },
  { church_id: 1001, name: "Iglesia Vieja", active: false, district_id: 100, translations: [], ...stamp },
  { church_id: 1002, name: "Iglesia Libre", active: true, district_id: 101, translations: [], active_clubs_count: 0, ...stamp },
];

const level = (delete_: boolean) => ({ create: true, update: true, delete: delete_ });
const superCaps: TerritoryCapabilities = {
  unions: level(true),
  localFields: level(true),
  districts: level(true),
  churches: level(true),
};
const adminCaps: TerritoryCapabilities = {
  unions: level(false),
  localFields: level(false),
  districts: level(false),
  churches: level(false),
};

function renderPage(capabilities = superCaps, data: Partial<{ unions: AdminUnion[] }> = {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <TerritoryPageClient
        unions={data.unions ?? unions}
        localFields={localFields}
        districts={districts}
        churches={churches}
        countries={countries}
        divisions={divisions}
        capabilities={capabilities}
      />
    </NextIntlClientProvider>,
  );
}

const column = (name: string) => screen.getByRole("region", { name });

function setPhone(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.query = "u=1";
  mocks.width = 0;
  // @ts-expect-error jsdom has no matchMedia: the component falls back to desktop.
  delete window.matchMedia;
});

afterEach(() => {
  cleanup();
});

describe("TerritoryPageClient: columns", () => {
  it("renders the four columns from the data, with counts and sublines", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Uniones a iglesias" })).toBeInTheDocument();
    for (const name of ["Uniones", "Campos locales", "Distritos", "Iglesias"]) {
      expect(column(name)).toBeInTheDocument();
    }
    // 2 active unions are listed; the inactive one hides behind the footer.
    const unionColumn = within(column("Uniones"));
    expect(unionColumn.getByRole("button", { name: /Unión Mexicana Interoceánica/ })).toHaveTextContent("IOMU · México");
    expect(unionColumn.queryByText("Unión Antigua")).not.toBeInTheDocument();
    // Local fields of the picked union only, with clubs in the subline and districts as the number.
    const fields = within(column("Campos locales"));
    expect(fields.getByRole("button", { name: /Asociación Centro de Veracruz/ })).toHaveTextContent("ACV · 7 clubes");
    expect(fields.getByRole("button", { name: /Asociación Sur/ })).toHaveTextContent("ASU · Sin clubes");
    expect(fields.queryByText("Asociación Norte")).not.toBeInTheDocument();
    // Nothing picked below: the note asks for a parent.
    expect(within(column("Distritos")).getByText("Elige un campo local para ver sus distritos.")).toBeInTheDocument();
    expect(
      screen.getByText(/2 uniones activas · 3 campos locales · 3 distritos · 2 iglesias\./),
    ).toBeInTheDocument();
  });

  it("opens on the first active union when the URL has no selection", () => {
    mocks.query = "";
    renderPage();
    expect(within(column("Uniones")).getByRole("button", { name: /Unión Mexicana del Norte/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("picking a union filters the local fields and writes the selection to the URL", async () => {
    renderPage();
    const user = userEvent.setup();

    await user.click(within(column("Uniones")).getByRole("button", { name: /Unión Mexicana del Norte/ }));

    const fields = within(column("Campos locales"));
    expect(fields.getByText("Asociación Norte")).toBeInTheDocument();
    expect(fields.queryByText("Asociación Centro de Veracruz")).not.toBeInTheDocument();
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/catalogs/territory?u=2", { scroll: false });
  });

  it("restores a deep selection from the URL, ancestors included", () => {
    mocks.query = "c=1000";
    renderPage();
    expect(within(column("Distritos")).getByRole("button", { name: /Distrito Orión/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(column("Iglesias")).getByText("Iglesia Central")).toBeInTheDocument();
    // Path of abbreviations and the kind in the selected-row bar.
    expect(screen.getByLabelText("Fila elegida")).toHaveTextContent("Iglesia · IOMU › ACV › Distrito Orión · 2 clubes");
  });

  it("the footer toggles the inactive rows of its column", async () => {
    mocks.query = "u=1&lf=10";
    renderPage();
    const user = userEvent.setup();
    const districtsColumn = within(column("Distritos"));

    expect(districtsColumn.queryByText("Distrito Cerrado")).not.toBeInTheDocument();
    expect(districtsColumn.getByText("1 inactivo")).toBeInTheDocument();

    const toggle = districtsColumn.getByRole("button", { name: "Mostrar 1 distrito inactivo" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);

    expect(districtsColumn.getByText("Distrito Cerrado")).toBeInTheDocument();
    expect(districtsColumn.getByRole("button", { name: "Ocultar distritos inactivos" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("showing inactive rows never changes the selection", async () => {
    mocks.query = "u=1&lf=10&d=102";
    renderPage();
    const user = userEvent.setup();
    const districtsColumn = within(column("Distritos"));
    expect(districtsColumn.getByText("Distrito Cerrado")).toBeInTheDocument();

    // Hide: the inactive pick drops out. Show again: it must stay out.
    await user.click(districtsColumn.getByRole("button", { name: "Ocultar distritos inactivos" }));
    mocks.replace.mockClear();
    await user.click(districtsColumn.getByRole("button", { name: /^Mostrar 1 distrito inactivo/ }));

    expect(districtsColumn.getByRole("button", { name: /Distrito Cerrado/ })).toHaveAttribute("aria-pressed", "false");
    expect(mocks.replace).not.toHaveBeenCalledWith(expect.stringContaining("d=102"), expect.anything());
  });

  it("offers no + under an inactive parent", () => {
    mocks.query = "u=1&lf=10&d=102";
    renderPage();
    expect(within(column("Iglesias")).queryByRole("button", { name: /Nueva iglesia/ })).not.toBeInTheDocument();
    expect(within(column("Distritos")).getByRole("button", { name: /Nuevo distrito/ })).toBeInTheDocument();
  });

  it("the + button creates inside the picked parent, with that parent preset", async () => {
    mocks.query = "u=1";
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Nuevo campo local en Unión Mexicana Interoceánica" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Crear campo local" })).toBeInTheDocument();
    expect(dialog.querySelector('input[name="union_id"]')).toHaveValue("1");
    // There is no Activo switch any more.
    expect(within(dialog).queryByText("Activo")).not.toBeInTheDocument();
  });

  it("hides + without the create capability and before the parent is picked", () => {
    mocks.query = "";
    renderPage({ ...superCaps, localFields: { create: false, update: true, delete: true } });
    expect(screen.queryByRole("button", { name: /Nuevo campo local/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nuevo distrito/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva unión" })).toBeInTheDocument();
  });

  it("shows the empty state with a create button when there are no unions", () => {
    renderPage(superCaps, { unions: [] });
    expect(screen.getByText(/Todavía no hay uniones\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva unión" })).toBeInTheDocument();
  });
});

describe("TerritoryPageClient: row actions", () => {
  it("offers Desactivar only with the delete capability and says who can otherwise", () => {
    mocks.query = "u=1&lf=10";
    const { unmount } = renderPage(superCaps);
    expect(screen.getByRole("button", { name: "Desactivar…" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Editar/ })).toBeInTheDocument();
    unmount();

    renderPage(adminCaps);
    expect(screen.queryByRole("button", { name: "Desactivar…" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Editar/ })).toBeInTheDocument();
    expect(screen.getByText(/Desactivar lo hace un super administrador\./)).toBeInTheDocument();
  });

  it("explains the active dependants instead of asking, and «Ver» opens the row", async () => {
    mocks.query = "u=1&lf=10";
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Desactivar…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("No se puede desactivar Asociación Centro de Veracruz")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/2 distritos activos dependen de él\. Desactívalos o muévelos a otro campo local primero\./),
    ).toBeInTheDocument();
    expect(mocks.deleteLocalField).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Ver 2 distritos" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(within(column("Distritos")).getByText("Distrito Orión")).toBeInTheDocument();
  });

  it("blocks a church that still has active clubs, without a link", async () => {
    mocks.query = "c=1000";
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Desactivar…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/2 clubes activos la usan\. Muévelos a otra iglesia o desactívalos primero\./)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /^Ver/ })).not.toBeInTheDocument();
  });

  it("asks before deactivating a row with no dependants, and calls the delete action", async () => {
    mocks.query = "u=1&lf=11";
    mocks.deleteLocalField.mockResolvedValue({ ok: true });
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Desactivar…" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("¿Desactivar Asociación Sur?")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Sus clubes ya no podrán elegirlo y deja de aparecer en los filtros del panel\. Lo que ya lo usa no cambia\./),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Puedes reactivarlo desde Inactivos.")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Desactivar" }));

    await waitFor(() => expect(mocks.deleteLocalField).toHaveBeenCalledWith(11));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Asociación Sur desactivado");
  });

  it("maps a 409 from the server to the blocked dialog when the page data was stale", async () => {
    mocks.query = "u=1&lf=11";
    mocks.deleteLocalField.mockResolvedValue({
      error: "conflict",
      conflict: { code: "ADMIN_LOCAL_FIELD_HAS_ACTIVE_DISTRICTS", count: 3 },
    });
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Desactivar…" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Desactivar" }));

    const dialog = await screen.findByText(/3 distritos activos dependen de él\./);
    expect(dialog).toBeInTheDocument();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it("reactivates an inactive row with the reactivate action", async () => {
    mocks.query = "c=1001";
    mocks.reactivateChurch.mockResolvedValue({ ok: true });
    renderPage();
    const user = userEvent.setup();

    expect(screen.queryByRole("button", { name: "Desactivar…" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reactivar" }));

    await waitFor(() => expect(mocks.reactivateChurch).toHaveBeenCalledWith(1001));
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Iglesia Vieja reactivada");
  });

  it("does not reactivate under an inactive parent", async () => {
    mocks.query = "u=1&lf=13";
    renderPage(
      superCaps,
      { unions: unions.map((u) => (u.union_id === 1 ? { ...u, active: false } : u)) },
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Reactivar" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("No se puede reactivar Misión Vieja")).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Está en Unión Mexicana Interoceánica, que está inactiva\. Reactiva primero la unión/),
    ).toBeInTheDocument();
    expect(mocks.reactivateLocalField).not.toHaveBeenCalled();
  });

  it("opens the edit form for a local field without a zone, saying why", async () => {
    mocks.query = "u=1&lf=13";
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Reactivar" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Para reactivarlo elige su zona horaria/)).toBeInTheDocument();
    expect(dialog.querySelector('input[name="reactivate"]')).toHaveValue("true");
    expect(mocks.reactivateLocalField).not.toHaveBeenCalled();
  });

  it("shows «Sin zona horaria» for a local field that has none", () => {
    mocks.query = "u=1&lf=11";
    renderPage();
    expect(screen.getByLabelText("Fila elegida")).toHaveTextContent("Campo local · IOMU · Sin zona horaria · 0 clubes");
  });
});

describe("TerritoryPageClient: phone", () => {
  it("shows one column at a time: picking moves focus to the next level, back returns", async () => {
    setPhone(true);
    mocks.query = "u=1";
    renderPage();
    const user = userEvent.setup();

    // The local fields column is the current one; its header says where it is.
    expect(within(column("Campos locales")).getByText("en IOMU")).toBeInTheDocument();
    expect(column("Campos locales")).toHaveAttribute("data-visible", "true");
    expect(column("Uniones")).toHaveAttribute("data-visible", "false");

    await user.click(within(column("Campos locales")).getByRole("button", { name: /Asociación Centro de Veracruz/ }));

    const districtsColumn = column("Distritos");
    expect(districtsColumn).toHaveAttribute("data-visible", "true");
    await waitFor(() => expect(document.activeElement).toBe(within(districtsColumn).getByRole("button", { name: /Distrito Centro/ })));

    await user.click(within(districtsColumn).getByRole("button", { name: "Volver a Campos locales" }));

    expect(column("Campos locales")).toHaveAttribute("data-visible", "true");
    expect(within(column("Distritos")).getByText("Elige un campo local para ver sus distritos.")).toBeInTheDocument();
  });

  it("keeps focus on the picked row on desktop", async () => {
    setPhone(false);
    renderPage();
    const user = userEvent.setup();
    const row = within(column("Campos locales")).getByRole("button", { name: /Asociación Centro de Veracruz/ });

    await user.click(row);

    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(document.activeElement).toBe(row);
  });
});

describe("TerritoryPageClient: columns follow the container width", () => {
  it("shows four columns from 720px", () => {
    mocks.width = 900;
    mocks.query = "u=1&lf=10";
    renderPage();
    for (const name of ["Uniones", "Campos locales", "Distritos", "Iglesias"]) {
      expect(column(name)).toHaveAttribute("data-visible", "true");
    }
  });

  it("shows the deepest pick and its children between 400 and 719px, with back on the left", async () => {
    mocks.width = 600;
    mocks.query = "u=1&lf=10";
    renderPage();
    const user = userEvent.setup();

    expect(column("Uniones")).toHaveAttribute("data-visible", "false");
    expect(column("Campos locales")).toHaveAttribute("data-visible", "true");
    expect(column("Distritos")).toHaveAttribute("data-visible", "true");
    expect(column("Iglesias")).toHaveAttribute("data-visible", "false");

    await user.click(within(column("Campos locales")).getByRole("button", { name: "Volver a Uniones" }));

    expect(column("Uniones")).toHaveAttribute("data-visible", "true");
    expect(column("Campos locales")).toHaveAttribute("data-visible", "true");
    expect(column("Distritos")).toHaveAttribute("data-visible", "false");
  });

  it("keeps the last two columns when a church is picked", () => {
    mocks.width = 600;
    mocks.query = "u=1&lf=10&d=100&c=1000";
    renderPage();
    expect(column("Distritos")).toHaveAttribute("data-visible", "true");
    expect(column("Iglesias")).toHaveAttribute("data-visible", "true");
    expect(column("Campos locales")).toHaveAttribute("data-visible", "false");
  });

  it("falls to one column under 400px", () => {
    mocks.width = 360;
    mocks.query = "u=1";
    renderPage();
    expect(column("Campos locales")).toHaveAttribute("data-visible", "true");
    expect(column("Uniones")).toHaveAttribute("data-visible", "false");
    expect(column("Distritos")).toHaveAttribute("data-visible", "false");
  });
});
