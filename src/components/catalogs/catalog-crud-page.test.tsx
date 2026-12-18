import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  deactivate: vi.fn(),
  reactivate: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: mocks.refresh }),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock("@/lib/v2/panel-path-context", () => ({ usePanelPath: () => ({ toPanelPath: (p: string) => p }) }));
vi.mock("@/lib/catalogs/actions", () => ({
  deactivateCatalogItemAction: mocks.deactivate,
  reactivateCatalogItemAction: mocks.reactivate,
}));

import { CatalogCrudPage } from "@/components/catalogs/catalog-crud-page";
import { entityConfigs } from "@/lib/catalogs/entities";

const items = [
  { year_id: 3, start_date: "2026-02-01T00:00:00.000Z", end_date: "2027-01-31T00:00:00.000Z", active: true },
  { year_id: 2, start_date: "2025-02-01T00:00:00.000Z", end_date: "2026-01-31T00:00:00.000Z", active: true },
  { year_id: 1, start_date: "2024-02-01T00:00:00.000Z", end_date: "2025-01-31T00:00:00.000Z", active: false },
];

function renderPage(props: Partial<React.ComponentProps<typeof CatalogCrudPage>> = {}) {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CatalogCrudPage
        config={entityConfigs["ecclesiastical-years"]}
        items={items}
        selectOptions={{}}
        createAction={vi.fn(async () => ({}))}
        updateActionBase={vi.fn(async () => ({}))}
        entityKey="ecclesiastical-years"
        routeBase="/dashboard/catalogs/ecclesiastical-years"
        canCreate
        canEdit
        canDelete
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("CatalogCrudPage (años eclesiásticos)", () => {
  it("splits the inactive rows from the API into the Inactivos tab", async () => {
    renderPage();
    expect(screen.getByRole("tab", { name: /Activos\s*2/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Inactivos\s*1/ })).toBeInTheDocument();
    expect(screen.getByText("2 años eclesiásticos activos · 1 inactivo.")).toBeInTheDocument();
    expect(screen.queryAllByText("1 feb 2024").length).toBe(0);

    await userEvent.setup().click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(screen.getAllByText("1 feb 2024").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("1 feb 2026").length).toBe(0);
  });

  it("shows dates for the locale, no ID column, and a row menu per year", async () => {
    renderPage();
    expect(screen.getAllByText("1 feb 2026").length).toBeGreaterThan(0);
    expect(screen.queryByText(/T00:00:00/)).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "ID" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /acciones/i }).length).toBeGreaterThan(0);
  });

  it("has no Activo control in the form", async () => {
    renderPage();
    await userEvent.setup().click(screen.getByRole("button", { name: "Nuevo año eclesiástico" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector('[name="active"]')).toBeNull();
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("shows the blocked dialog with role assignments when the API answers 409", async () => {
    mocks.deactivate.mockResolvedValue({
      error: "en uso",
      conflict: { code: "ADMIN_ECCLESIASTICAL_YEAR_HAS_ACTIVE_ASSIGNMENTS", count: 37 },
    });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    await user.click(await screen.findByRole("menuitem", { name: /Desactivar/ }));
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText("¿Desactivar 2026–2027?")).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("No se puede desactivar 2026–2027")).toBeInTheDocument();
    expect(screen.getByText(/37 asignaciones de rol lo usan/)).toBeInTheDocument();
    expect(mocks.deactivate).toHaveBeenCalledWith("ecclesiastical-years", "3");
  });

  it("reactivates an inactive year with a toast and a refresh", async () => {
    mocks.reactivate.mockResolvedValue({ ok: true });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /Inactivos/ }));
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["Editar", "Reactivar"]);
    await user.click(items[1]!);
    await waitFor(() => expect(mocks.reactivate).toHaveBeenCalledWith("ecclesiastical-years", "1"));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith("2024–2025 reactivado"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("without the delete capability: no Desactivar…, Inactivos read-only", async () => {
    renderPage({ canDelete: false });
    const user = userEvent.setup();
    expect(screen.getByText(/Desactivar lo hace un super administrador\./)).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /acciones/i })[0]!);
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual(["Editar"]);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("tab", { name: /Inactivos/ }));
    expect(screen.queryAllByRole("button", { name: /acciones/i })).toHaveLength(0);
  });
});
