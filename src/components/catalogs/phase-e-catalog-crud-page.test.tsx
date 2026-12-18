import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { PhaseEActionState } from "@/lib/phase-e-catalogs/actions";
import messages from "../../../messages/es.json";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  search: "",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }),
  usePathname: () => "/dashboard/catalogs/finance-categories",
  useSearchParams: () => new URLSearchParams(mocks.search),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import {
  PhaseECatalogCrudPage,
  type PhaseECatalogCrudPageProps,
} from "@/components/catalogs/phase-e-catalog-crud-page";

const typeField = {
  name: "type",
  label: "Tipo",
  placeholder: "Selecciona un tipo",
  options: [
    { value: "0", label: "Ingreso" },
    { value: "1", label: "Egreso" },
  ],
};

function renderPage(overrides: Partial<PhaseECatalogCrudPageProps> = {}) {
  const props: PhaseECatalogCrudPageProps = {
    title: "Categorías de finanzas",
    entityLabel: "Categoría",
    emptyIcon: null,
    includeDescription: false,
    idField: "finance_category_id",
    nameField: "name",
    items: [
      { finance_category_id: 1, name: "Diezmos", type: 0, active: true },
      { finance_category_id: 2, name: "Materiales", type: 1, active: true },
    ],
    meta: { page: 1, limit: 50, total: 2, totalPages: 1 },
    slug: "finance-categories",
    counts: { active: 2, inactive: 0 },
    canCreate: true,
    canEdit: true,
    canDelete: true,
    createAction: vi.fn(async () => ({})),
    updateAction: vi.fn(async () => ({})),
    deleteAction: vi.fn(async () => ({})),
    reactivateAction: vi.fn(async () => ({})),
    ...overrides,
  };
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <PhaseECatalogCrudPage {...props} />
    </NextIntlClientProvider>,
  );
  return props;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = "";
});

afterEach(() => {
  cleanup();
});

describe("PhaseECatalogCrudPage - type field", () => {
  it("shows the type of every category in the list, including income (0)", () => {
    renderPage({ typeField });
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]!).getByText("Ingreso")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("Egreso")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Tipo" })).toBeInTheDocument();
  });

  it("requires a type in the create form and submits it", async () => {
    const createAction = vi.fn(async (...[, data]: [PhaseEActionState, FormData]) => (data ? {} : {}) as PhaseEActionState);
    renderPage({ typeField, createAction });
    const user = userEvent.setup();

    await user.click(screen.getAllByRole("button", { name: /nueva categor/i })[0]!);
    const dialog = await screen.findByRole("dialog");
    const select = within(dialog).getByLabelText(/^Tipo/);
    expect(select).toBeRequired();
    await user.selectOptions(select, "1");
    await user.type(within(dialog).getByLabelText(/^Nombre(?! en)/), "Transporte");
    await user.click(
      within(dialog).getByRole("button", { name: messages.catalogs.phaseE.createSubmit }),
    );

    expect(createAction).toHaveBeenCalledTimes(1);
    const formData = createAction.mock.calls[0]![1];
    expect(formData.get("type")).toBe("1");
    expect(formData.get("name")).toBe("Transporte");
  });

  it("preselects the stored type when editing (income = 0)", async () => {
    renderPage({ typeField });
    const user = userEvent.setup();

    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    await user.click(await screen.findByRole("menuitem", { name: messages.catalogs.phaseE.edit }));

    const select = (await screen.findByLabelText(/^Tipo/)) as HTMLSelectElement;
    expect(select.value).toBe("0");
  });

  it("does not render a type column or field when the catalog has none", () => {
    renderPage();
    expect(screen.queryByRole("columnheader", { name: "Tipo" })).not.toBeInTheDocument();
  });
});

describe("PhaseECatalogCrudPage - dialogs", () => {
  async function openCreate(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getAllByRole("button", { name: /nueva categor/i })[0]!);
    return screen.findByRole("dialog");
  }

  async function openEdit(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    await user.click(await screen.findByRole("menuitem", { name: messages.catalogs.phaseE.edit }));
    return screen.findByRole("dialog");
  }

  it("uses an edit-specific description and a create description with the article", async () => {
    renderPage({ typeField });
    const user = userEvent.setup();

    const createDialog = await openCreate(user);
    expect(
      within(createDialog).getByText("Completa los campos para crear un registro de categoría."),
    ).toBeInTheDocument();
    await user.click(within(createDialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const editDialog = await openEdit(user);
    expect(
      within(editDialog).getByText("Modifica los campos del registro de categoría."),
    ).toBeInTheDocument();
    expect(within(editDialog).queryByText(/Completa los campos/)).not.toBeInTheDocument();
  });

  it("confirms a successful create with a toast and closes the dialog", async () => {
    const createAction = vi.fn(async () => ({ success: true }));
    renderPage({ typeField, createAction });
    const user = userEvent.setup();

    const dialog = await openCreate(user);
    await user.selectOptions(within(dialog).getByLabelText(/^Tipo/), "0");
    await user.type(within(dialog).getByLabelText(/^Nombre(?! en)/), "Ofrendas");
    await user.click(within(dialog).getByRole("button", { name: "Crear" }));

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Categoría de finanzas creada"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("confirms a successful update with a toast and closes the dialog", async () => {
    const updateAction = vi.fn(async () => ({ success: true }));
    renderPage({ typeField, updateAction });
    const user = userEvent.setup();

    const dialog = await openEdit(user);
    await user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Categoría de finanzas actualizada"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("confirms a successful deactivation with a toast", async () => {
    const deleteAction = vi.fn(async () => ({ success: true }));
    renderPage({ typeField, deleteAction });
    const user = userEvent.setup();

    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    await user.click(await screen.findByRole("menuitem", { name: /Desactivar/ }));
    const dialog = await screen.findByRole("alertdialog");
    // The backend only sets active=false: the copy must not promise a hard delete.
    expect(within(dialog).getByText("¿Desactivar Diezmos?")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Deja de ofrecerse en los formularios. Lo que ya lo usa no cambia."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Puedes reactivarla desde Inactivos/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/no se puede deshacer/i)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Desactivar" }));

    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Diezmos desactivada"));
    expect(deleteAction).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps what the user typed when the server rejects a create", async () => {
    const createAction = vi.fn(async () => ({ error: "Ya existe una categoría con ese nombre." }));
    renderPage({ typeField, createAction });
    const user = userEvent.setup();

    const dialog = await openCreate(user);
    await user.selectOptions(within(dialog).getByLabelText(/^Tipo/), "1");
    await user.type(within(dialog).getByLabelText(/^Nombre(?! en)/), "Transporte");
    await user.click(within(dialog).getByRole("button", { name: "Crear" }));

    expect(await within(dialog).findByText("Ya existe una categoría con ese nombre.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Nombre(?! en)/)).toHaveValue("Transporte");
    expect(within(dialog).getByLabelText(/^Tipo/)).toHaveValue("1");
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it("keeps the edited values when the server rejects an update", async () => {
    const updateAction = vi.fn(async () => ({ error: "No se pudo actualizar el registro." }));
    renderPage({ typeField, updateAction });
    const user = userEvent.setup();

    const dialog = await openEdit(user);
    const name = within(dialog).getByLabelText(/^Nombre(?! en)/);
    await user.clear(name);
    await user.type(name, "Diezmos y ofrendas");
    await user.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));

    expect(await within(dialog).findByText("No se pudo actualizar el registro.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Nombre(?! en)/)).toHaveValue("Diezmos y ofrendas");
  });

  it("does not carry a rejected attempt into the next time the create dialog opens", async () => {
    const createAction = vi.fn(async () => ({ error: "Falló." }));
    renderPage({ typeField, createAction });
    const user = userEvent.setup();

    let dialog = await openCreate(user);
    await user.selectOptions(within(dialog).getByLabelText(/^Tipo/), "1");
    await user.type(within(dialog).getByLabelText(/^Nombre(?! en)/), "Transporte");
    await user.click(within(dialog).getByRole("button", { name: "Crear" }));
    await within(dialog).findByText("Falló.");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    dialog = await openCreate(user);
    expect(within(dialog).getByLabelText(/^Nombre(?! en)/)).toHaveValue("");
    expect(within(dialog).getByLabelText(/^Tipo/)).toHaveValue("");
  });
});

describe("PhaseECatalogCrudPage - embedded", () => {
  it("renders its own pane heading (h2, the page h1 lives in the catalogs layout) by default", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 2, name: "Categorías de finanzas" })).toBeInTheDocument();
  });

  it("renders no heading and keeps the create button when embedded in another page", () => {
    renderPage({ embedded: true });
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByText("Categorías de finanzas")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /nueva categor/i }).length).toBeGreaterThan(0);
  });

  it("hides the create button when embedded without create permission", () => {
    renderPage({ embedded: true, canCreate: false });
    expect(screen.queryByRole("button", { name: /nueva categor/i })).not.toBeInTheDocument();
  });
});

describe("PhaseECatalogCrudPage - status", () => {
  const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    return screen.findAllByRole("menuitem");
  };

  it("shows the Activos and Inactivos tabs with their numbers and the finding sentence", () => {
    renderPage({ counts: { active: 107, inactive: 3 } });
    expect(screen.getByRole("tab", { name: /Activos\s*107/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Inactivos\s*3/ })).toBeInTheDocument();
    expect(screen.getByText(/107 categorías de finanzas activas · 3 inactivas\./)).toBeInTheDocument();
  });

  it("asks the server for the inactive rows when the Inactivos tab is picked", async () => {
    renderPage({ counts: { active: 2, inactive: 1 } });
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(mocks.push).toHaveBeenCalledWith(expect.stringContaining("active=false"));
  });

  it("offers Editar and Desactivar… to someone with the delete capability", async () => {
    renderPage();
    const user = userEvent.setup();
    const items = await openMenu(user);
    expect(items.map((item) => item.textContent)).toEqual(["Editar", "Desactivar…"]);
  });

  it("hides Desactivar… without the delete capability and says who can deactivate", async () => {
    renderPage({ canDelete: false });
    const user = userEvent.setup();
    const items = await openMenu(user);
    expect(items.map((item) => item.textContent)).toEqual(["Editar"]);
    expect(screen.getByText(/Desactivar lo hace un super administrador\./)).toBeInTheDocument();
  });

  it("lists Reactivar (and no Desactivar…) on the Inactivos tab and reactivates with a toast", async () => {
    mocks.search = "active=false";
    const reactivateAction = vi.fn(async () => ({ success: true }));
    renderPage({
      items: [{ finance_category_id: 9, name: "Rifas", type: 0, active: false }],
      counts: { active: 2, inactive: 1 },
      reactivateAction,
    });
    const user = userEvent.setup();
    const items = await openMenu(user);
    expect(items.map((item) => item.textContent)).toEqual(["Editar", "Reactivar"]);
    await user.click(items[1]!);

    await waitFor(() => expect(reactivateAction).toHaveBeenCalledTimes(1));
    const sent = (reactivateAction.mock.calls[0] as unknown as [PhaseEActionState, FormData])[1];
    expect(sent.get("id")).toBe("9");
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("Rifas reactivada"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("keeps Inactivos read-only without the delete capability", () => {
    mocks.search = "active=false";
    renderPage({
      canDelete: false,
      items: [{ finance_category_id: 9, name: "Rifas", type: 0, active: false }],
      counts: { active: 2, inactive: 1 },
    });
    expect(screen.queryByRole("button", { name: /acciones/i })).not.toBeInTheDocument();
  });

  it("shows the blocked dialog with the count when the API answers 409", async () => {
    const deleteAction = vi.fn(async () => ({
      error: "en uso",
      conflict: { code: "ADMIN_FINANCE_CATEGORY_IN_USE", count: 4 },
    }));
    renderPage({ deleteAction });
    const user = userEvent.setup();

    await openMenu(user);
    await user.click(await screen.findByRole("menuitem", { name: /Desactivar/ }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Desactivar" }));

    const blocked = await screen.findByRole("alertdialog");
    expect(within(blocked).getByText("No se puede desactivar Diezmos")).toBeInTheDocument();
    expect(within(blocked).getByText(/4 registros lo usan/)).toBeInTheDocument();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    await user.click(within(blocked).getByRole("button", { name: "Entendido" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("has no Activo control in the create or edit forms", async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: /nueva categor/i })[0]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByLabelText(/^Activo/)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(dialog.querySelector('[name="active"]')).toBeNull();
  });

  it("explains an empty Inactivos tab and an empty list with the create button", () => {
    mocks.search = "active=false";
    renderPage({ items: [], counts: { active: 2, inactive: 0 } });
    expect(screen.getByText(/No hay categorías de finanzas inactivas\./)).toBeInTheDocument();
  });

  it("explains an empty Activos tab with the create button", () => {
    renderPage({ items: [], counts: { active: 0, inactive: 0 } });
    expect(screen.getAllByText("Todavía no hay categorías de finanzas.").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /nueva categor/i }).length).toBeGreaterThan(0);
  });
});
